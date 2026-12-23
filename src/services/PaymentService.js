/**
 * Payment Service
 * Orchestrates payment lifecycle, signed callback processing, idempotency checks (NFR-16),
 * and payment retries / method switching (FR-47).
 */

const { transaction, query } = require('../../config/database');
const { ORDER_STATUS, PAYMENT_STATUS, PAYMENT_METHOD } = require('../../config/constants');
const PaymentModel = require('../models/PaymentModel');
const PaymentGatewayService = require('./PaymentGatewayService');
const OrderModel = require('../models/OrderModel');
const AuditModel = require('../models/AuditModel');
const NotificationModel = require('../models/NotificationModel');
const { getPaymentAdapter } = require('../adapters/payment');

class PaymentService {
  /**
   * Process a signed callback from the payment gateway (FR-46, NFR-15, NFR-16)
   */
  static async handleGatewayCallback(callbackPayload) {
    const {
      order_id,
      amount,
      method,
      idempotency_key,
      status, // 'success' or 'failed'
      gateway_ref,
      failure_reason,
      signature
    } = callbackPayload;

    // 1. Verify HMAC-SHA256 signature (NFR-15)
    const isValidSignature = await PaymentGatewayService.verifySignature(callbackPayload, signature);
    if (!isValidSignature) {
      await AuditModel.log({
        action: 'PAYMENT_CALLBACK_SIGNATURE_FAILED',
        entityType: 'payment',
        entityId: order_id,
        details: { reason: 'Tampered or invalid signature', idempotency_key }
      });
      throw new Error('Invalid or forged payment signature. Callback rejected.');
    }

    // 2. Check Idempotency Key (NFR-16: Replay attacks & duplicate callbacks)
    const existingPayment = await PaymentModel.findByIdempotencyKey(idempotency_key);
    if (existingPayment) {
      if (existingPayment.status === PAYMENT_STATUS.PAID) {
        // Already processed successfully, return idempotent response
        console.log(`[PaymentService] Duplicate callback ignored for key: ${idempotency_key}`);
        return {
          idempotent: true,
          success: true,
          orderId: existingPayment.order_id,
          paymentStatus: existingPayment.status,
          message: 'Payment was already processed previously (Idempotent response).'
        };
      }
    }

    // 3. Process status update in atomic transaction
    return await transaction(async (conn) => {
      const [orderRows] = await conn.query('SELECT * FROM orders WHERE id = ? FOR UPDATE', [order_id]);
      if (!orderRows.length) throw new Error(`Order #${order_id} not found.`);
      const order = orderRows[0];

      let paymentId = existingPayment ? existingPayment.id : null;
      if (!paymentId) {
        paymentId = await PaymentModel.create({
          order_id,
          customer_id: order.customer_id,
          payment_method: method || order.payment_method,
          amount: parseFloat(amount),
          status: status === 'success' ? PAYMENT_STATUS.PAID : PAYMENT_STATUS.FAILED,
          gateway_reference: gateway_ref || `GW-${Date.now()}`,
          idempotency_key,
          failure_reason: failure_reason || null
        }, conn);
      }

      if (status === 'success') {
        // Payment Succeeded: mark order as Placed & Paid
        await PaymentModel.updateStatus(paymentId, {
          status: PAYMENT_STATUS.PAID,
          gateway_reference: gateway_ref || `GW-${Date.now()}`,
          paid_at: new Date()
        }, conn);

        await conn.query(
          `UPDATE orders 
           SET status = ?, payment_status = ?, paid_at = NOW(), payment_expires_at = NULL 
           WHERE id = ? OR parent_order_id = ?`,
          [ORDER_STATUS.PLACED, PAYMENT_STATUS.PAID, order_id, order_id]
        );

        await conn.query(
          `INSERT INTO order_status_history (order_id, old_status, new_status, notes, changed_by_user_id)
           VALUES (?, 'awaiting_payment', 'placed', ?, ?)`,
          [order_id, `Online payment confirmed via ${method.toUpperCase()} (Ref: ${gateway_ref || 'N/A'})`, order.customer_id]
        );

        // Notify customer and seller
        await conn.query(
          `INSERT INTO notifications (user_id, title, message, link_url)
           VALUES (?, 'Payment Received', ?, ?)`,
          [order.customer_id, `Your payment of Rs. ${amount} for order #${order.order_number} was confirmed!`, `/customer/orders/${order_id}`]
        );

        await NotificationModel.notifySellersOfOrder(conn, order_id, 'New Order Received',
          (r) => require('./OrderService').newOrderMessage(r));

        await conn.query(
          `INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details)
           VALUES (?, 'ONLINE_PAYMENT_SUCCESS', 'order', ?, ?)`,
          [order.customer_id, String(order_id), JSON.stringify({ amount, method, gateway_ref, idempotency_key })]
        );

        return {
          success: true,
          orderId: order.id,
          orderNumber: order.order_number,
          paymentStatus: PAYMENT_STATUS.PAID,
          message: 'Payment confirmed successfully.'
        };
      } else {
        // Payment Failed: leave in awaiting_payment for retry (FR-47)
        await PaymentModel.updateStatus(paymentId, {
          status: PAYMENT_STATUS.FAILED,
          failure_reason: failure_reason || 'Declined by bank/wallet provider'
        }, conn);

        await conn.query(
          `UPDATE orders SET payment_status = ? WHERE id = ?`,
          [PAYMENT_STATUS.FAILED, order_id]
        );

        await conn.query(
          `INSERT INTO order_status_history (order_id, old_status, new_status, notes, changed_by_user_id)
           VALUES (?, ?, ?, ?, ?)`,
          [order_id, order.status, order.status, `Online payment failed: ${failure_reason || 'Declined by gateway'}`, order.customer_id]
        );

        await conn.query(
          `INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details)
           VALUES (?, 'ONLINE_PAYMENT_FAILED', 'order', ?, ?)`,
          [order.customer_id, String(order_id), JSON.stringify({ amount, method, failure_reason, idempotency_key })]
        );

        return {
          success: false,
          orderId: order.id,
          orderNumber: order.order_number,
          paymentStatus: PAYMENT_STATUS.FAILED,
          error: failure_reason || 'Payment was declined or cancelled.'
        };
      }
    });
  }

  /**
   * Retry or switch payment method for an unpaid order without rebuilding cart (FR-47)
   */
  static async switchPaymentMethod(orderId, customerId, newPaymentMethod) {
    return await transaction(async (conn) => {
      const [orders] = await conn.query(
        'SELECT * FROM orders WHERE id = ? AND customer_id = ? FOR UPDATE',
        [orderId, customerId]
      );
      if (!orders.length) throw new Error('Order not found.');
      const order = orders[0];

      if (order.status !== ORDER_STATUS.AWAITING_PAYMENT && order.status !== ORDER_STATUS.PLACED) {
        throw new Error(`Cannot change payment method in status: ${order.status}.`);
      }

      if (order.payment_status === PAYMENT_STATUS.PAID) {
        throw new Error('This order is already paid.');
      }

      const adapter = getPaymentAdapter(newPaymentMethod);
      const initResult = await adapter.initiatePayment({
        order_id: order.id,
        order_number: order.order_number,
        total_amount: order.total_amount,
        customer_id: customerId
      }, conn);

      if (!initResult.success) {
        throw new Error(initResult.error || 'Failed to initialize payment method.');
      }

      if (newPaymentMethod === PAYMENT_METHOD.COD) {
        // Switched to COD
        await conn.query(
          `UPDATE orders 
           SET payment_method = ?, payment_status = ?, status = ?, payment_expires_at = NULL 
           WHERE id = ?`,
          [PAYMENT_METHOD.COD, PAYMENT_STATUS.PENDING, ORDER_STATUS.PLACED, order.id]
        );

        if (order.status === ORDER_STATUS.AWAITING_PAYMENT) {
          await NotificationModel.notifySellersOfOrder(conn, order.id, 'New Order Received',
            (r) => require('./OrderService').newOrderMessage(r));
        }

        return {
          success: true,
          switchedToCod: true,
          orderId: order.id
        };
      } else if (initResult.paidInstantly) {
        // E.g. Store wallet paid instantly
        await conn.query(
          `UPDATE orders 
           SET payment_method = ?, payment_status = ?, status = ?, paid_at = NOW(), payment_expires_at = NULL 
           WHERE id = ?`,
          [newPaymentMethod, PAYMENT_STATUS.PAID, ORDER_STATUS.PLACED, order.id]
        );

        await PaymentModel.create({
          order_id: order.id,
          customer_id: customerId,
          payment_method: newPaymentMethod,
          amount: order.total_amount,
          status: PAYMENT_STATUS.PAID,
          gateway_reference: initResult.transactionRef,
          idempotency_key: `wallet_pay_${order.id}_${Date.now()}`
        }, conn);

        if (order.status === ORDER_STATUS.AWAITING_PAYMENT) {
          await NotificationModel.notifySellersOfOrder(conn, order.id, 'New Order Received',
            (r) => require('./OrderService').newOrderMessage(r));
        }

        return {
          success: true,
          paidInstantly: true,
          orderId: order.id
        };
      } else {
        // Online hosted redirect
        await conn.query(
          `UPDATE orders SET payment_method = ? WHERE id = ?`,
          [newPaymentMethod, order.id]
        );

        return {
          success: true,
          requiresRedirect: true,
          redirectUrl: initResult.redirectUrl,
          orderId: order.id
        };
      }
    });
  }
}

module.exports = PaymentService;
