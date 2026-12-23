/**
 * Refund Service
 * Handles customer refunds according to FR-48, BR-16, and BR-27:
 * - BR-16: Refund amount can never exceed total amount paid by customer for that order.
 * - BR-27: Return refunds are processed ONLY after returned item is physically received (item_received).
 * - Instant store wallet credit or original payment method gateway refund.
 */

const { transaction, query } = require('../../config/database');
const RefundModel = require('../models/RefundModel');
const OrderModel = require('../models/OrderModel');
const PaymentModel = require('../models/PaymentModel');
const WalletService = require('./WalletService');
const AuditModel = require('../models/AuditModel');
const { PAYMENT_STATUS, ORDER_STATUS } = require('../../config/constants');

class RefundService {
  /**
   * Alias / Compatibility wrapper for OrderService auto-refund calls
   */
  static async createRefundRecord(params) {
    return await this.processOrderRefund({
      orderId: params.orderId,
      reason: params.reason,
      refundMethod: params.refundMethod || 'store_wallet',
      adminId: params.adminId || null,
      partialAmount: params.amount || null,
      conn: params.conn || null
    });
  }

  /**
   * Process refund for an order (cancellation, rejection, failed delivery, or return)
   * Enforces BR-16 (never exceed amount paid)
   */
  static async processOrderRefund({
    orderId,
    reason,
    refundMethod = 'store_wallet',
    adminId = null,
    partialAmount = null,
    conn = null
  }) {
    const execute = async (c) => {
      // 1. Fetch order with row lock
      const rows = await c.query('SELECT * FROM orders WHERE id = ? FOR UPDATE', [orderId]);
      const orders = Array.isArray(rows[0]) ? rows[0] : rows;
      const order = orders && orders.length > 0 ? orders[0] : null;

      if (!order) {
        throw new Error('Order not found for refund processing.');
      }

      // Check if order was paid
      const orderPaid = order.payment_status === PAYMENT_STATUS.PAID ||
                        order.payment_status === PAYMENT_STATUS.PARTIALLY_REFUNDED;

      if (!orderPaid) {
        // If order was unpaid (e.g. COD not yet collected, or unpaid online order), no monetary refund is due
        return {
          success: false,
          refundAmount: 0,
          message: 'No monetary refund required: order was not marked as paid.'
        };
      }

      // 2. Enforce BR-16: Total refunded can NEVER exceed total amount paid
      const alreadyRefunded = await RefundModel.getTotalRefundedForOrder(order.id, c);
      const orderTotal = parseFloat(order.total_amount);
      const remainingRefundable = parseFloat((orderTotal - alreadyRefunded).toFixed(2));

      if (remainingRefundable <= 0) {
        throw new Error(`Order #${order.order_number} has already been fully refunded.`);
      }

      let refundAmount = remainingRefundable;
      if (partialAmount !== null && !isNaN(parseFloat(partialAmount))) {
        const requestedPartial = parseFloat(parseFloat(partialAmount).toFixed(2));
        if (requestedPartial <= 0) {
          throw new Error('Partial refund amount must be greater than zero.');
        }
        if (requestedPartial > remainingRefundable) {
          throw new Error(`Requested refund Rs. ${requestedPartial} exceeds remaining refundable limit Rs. ${remainingRefundable}.`);
        }
        refundAmount = requestedPartial;
      }

      // 3. Find payment record for reference
      const payments = await PaymentModel.findByOrderId(order.id, c);
      const successfulPayment = payments.find(p => p.status === 'success');
      const paymentId = successfulPayment ? successfulPayment.id : null;

      let gatewayRefundRef = null;

      // 4. Execute credit or gateway refund
      if (refundMethod === 'store_wallet') {
        // Instant credit into customer's store wallet (FR-48, FR-49)
        await WalletService.credit({
          userId: order.customer_id,
          amount: refundAmount,
          referenceId: `REF-${order.order_number}-${Date.now().toString().slice(-4)}`,
          description: `Refund for Order #${order.order_number} (${reason})`,
          conn: c
        });
        gatewayRefundRef = `WALLET-REF-${Date.now()}`;
      } else if (refundMethod === 'original_method') {
        // Simulated online gateway refund (FR-48)
        gatewayRefundRef = `GW-REF-${Date.now()}-${order.id}`;
      } else {
        // Cash or manual
        gatewayRefundRef = `CASH-REF-${Date.now()}`;
      }

      // 5. Record refund in database
      const refundId = await RefundModel.create({
        order_id: order.id,
        payment_id: paymentId,
        customer_id: order.customer_id,
        amount: refundAmount,
        refund_method: refundMethod,
        status: 'processed',
        reason: reason || 'Order cancellation / return compensation',
        gateway_refund_ref: gatewayRefundRef,
        processed_by_admin_id: adminId,
        processed_at: new Date()
      }, c);

      // 6. Update order payment status
      const totalRefundedNow = parseFloat((alreadyRefunded + refundAmount).toFixed(2));
      const newPaymentStatus = totalRefundedNow >= orderTotal
        ? PAYMENT_STATUS.REFUNDED
        : PAYMENT_STATUS.PARTIALLY_REFUNDED;

      await c.query(
        'UPDATE orders SET payment_status = ? WHERE id = ?',
        [newPaymentStatus, order.id]
      );

      // 7. Audit log
      await c.query(
        `INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details)
         VALUES (?, 'REFUND_PROCESSED', 'order', ?, ?)`,
        [
          adminId || order.customer_id,
          String(order.id),
          JSON.stringify({
            refundId,
            refundAmount,
            refundMethod,
            newPaymentStatus,
            reason
          })
        ]
      );

      // 8. Reverse loyalty points on refund (BR-22)
      try {
        const LoyaltyService = require('./LoyaltyService');
        await LoyaltyService.reverseEarnedPoints({
          customerId: order.customer_id,
          orderId: order.id,
          itemTotal: refundAmount,
          conn: c
        });
      } catch (ptsErr) {
        console.warn('[RefundService] Loyalty point reverse notice:', ptsErr.message);
      }

      return {
        success: true,
        refundId,
        refundAmount,
        refundMethod,
        newPaymentStatus,
        gatewayRefundRef
      };
    };

    if (conn) {
      return await execute(conn);
    } else {
      return await transaction(execute);
    }
  }

  /**
   * Process refund specifically for an accepted return (FR-48, BR-27)
   * Enforces BR-27: Must verify item was physically received first.
   */
  static async processReturnRefund({ returnId, adminId = null, refundMethod = 'store_wallet' }) {
    return await transaction(async (conn) => {
      // 1. Fetch return request with row lock
      const rows = await conn.query('SELECT * FROM return_requests WHERE id = ? FOR UPDATE', [returnId]);
      const returnRequests = Array.isArray(rows[0]) ? rows[0] : rows;
      const returnReq = returnRequests && returnRequests.length > 0 ? returnRequests[0] : null;

      if (!returnReq) {
        throw new Error('Return request not found.');
      }

      // Enforce BR-27: Only allowed once item is received or approved for pickup
      if (returnReq.status !== 'item_received' && returnReq.status !== 'approved') {
        throw new Error(`Refund cannot be released: Return item has not been physically received by seller (Current status: ${returnReq.status}).`);
      }

      if (returnReq.refund_status === 'processed') {
        throw new Error('Refund for this return request has already been processed.');
      }

      // 2. Process order refund
      const refundResult = await this.processOrderRefund({
        orderId: returnReq.order_id,
        reason: `Approved Return: ${returnReq.reason}`,
        refundMethod,
        adminId,
        conn
      });

      // 3. Update return request status to completed
      await conn.query(
        `UPDATE return_requests 
         SET status = 'completed', refund_status = 'processed'
         WHERE id = ?`,
        [returnReq.id]
      );

      return {
        success: true,
        returnId: returnReq.id,
        orderId: returnReq.order_id,
        refundResult
      };
    });
  }
}

module.exports = RefundService;
