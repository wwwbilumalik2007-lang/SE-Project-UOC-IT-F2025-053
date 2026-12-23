/**
 * Seller Payout Service (FR-51, FR-52, BR-17, BR-18, BR-19, UC-25)
 * Manages seller payout cycle, 3-day hold window enforcement, statement generation, and admin approvals.
 */

const { transaction, query } = require('../../config/database');
const PayoutModel = require('../models/PayoutModel');
const ShopModel = require('../models/ShopModel');
const AuditModel = require('../models/AuditModel');

class PayoutService {
  /**
   * Generate a payout statement for a vendor for eligible delivered orders
   * Enforces BR-18 (3-day return window elapsed) and BR-19 (Net = Sales - Commission - COD cash already held by seller - Refunds)
   */
  static async generatePayoutStatement(shopId) {
    return await transaction(async (conn) => {
      // 1. Fetch shop and seller details
      const [shopRows] = await conn.query('SELECT * FROM shops WHERE id = ?', [shopId]);
      if (!shopRows || shopRows.length === 0) {
        throw new Error('Shop not found.');
      }
      const shop = shopRows[0];

      // 2. Fetch eligible orders (BR-18)
      const eligibleOrders = await PayoutModel.getEligibleOrdersForShop(shopId, 3, conn);

      if (!eligibleOrders.length) {
        throw new Error('No eligible delivered orders found for payout. Orders must be delivered for at least 3 days to clear the customer return window.');
      }

      // 3. Compute totals
      const total = (key) => parseFloat(eligibleOrders.reduce((sum, o) => sum + o[key], 0).toFixed(2));
      const grossSales = total('sales_amount');
      const commissionDeducted = total('commission_due');
      const heldCodCash = total('cash_held');
      const refundsDeducted = total('refund_amount');
      // Negative result means the seller owes the platform (BR-19)
      const netPayoutAmount = total('net_amount');
      const orderIds = eligibleOrders.map(o => o.id);
      const earliestDelivery = eligibleOrders[0].delivered_at;
      const latestDelivery = eligibleOrders[eligibleOrders.length - 1].delivered_at;

      // 4. Create payout record
      const periodStart = new Date(earliestDelivery).toISOString().slice(0, 10);
      const periodEnd = new Date(latestDelivery).toISOString().slice(0, 10);

      const payoutId = await PayoutModel.create({
        seller_id: shop.seller_id,
        shop_id: shop.id,
        period_start: periodStart,
        period_end: periodEnd,
        gross_sales: grossSales,
        commission_deducted: commissionDeducted,
        refunds_deducted: refundsDeducted,
        held_cod_cash: heldCodCash,
        net_payout_amount: netPayoutAmount,
        bank_name: shop.bank_name || 'Bank of Punjab / Raast',
        account_number: shop.account_number || 'PK98BPUN00000000',
        status: 'pending_approval',
        statement_notes: `Generated statement covering ${orderIds.length} cleared orders.`
      }, conn);

      // 5. Link orders to this payout
      await PayoutModel.linkOrdersToPayout(payoutId, orderIds, conn);

      // 6. Audit log
      await conn.query(
        `INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details)
         VALUES (?, 'SELLER_PAYOUT_GENERATED', 'seller_payout', ?, ?)`,
        [
          shop.seller_id,
          String(payoutId),
          JSON.stringify({
            shopId: shop.id,
            ordersCount: orderIds.length,
            grossSales,
            commissionDeducted,
            netPayoutAmount
          })
        ]
      );

      return {
        success: true,
        payoutId,
        ordersCount: orderIds.length,
        grossSales,
        commissionDeducted,
        heldCodCash,
        refundsDeducted,
        netPayoutAmount
      };
    });
  }

  /**
   * Admin approves and marks payout as paid with bank reference (FR-52)
   */
  static async markPayoutPaid({ payoutId, adminId, bankTransferRef, statementNotes }) {
    if (!bankTransferRef || bankTransferRef.trim().length === 0) {
      throw new Error('Bank transfer transaction reference number is required.');
    }

    return await transaction(async (conn) => {
      const payout = await PayoutModel.findById(payoutId);
      if (!payout) {
        throw new Error('Payout record not found.');
      }

      if (payout.status === 'paid') {
        throw new Error('This payout has already been marked as paid.');
      }

      await PayoutModel.updateStatus(
        payoutId,
        'paid',
        {
          bank_transfer_ref: bankTransferRef.trim(),
          approved_by_admin_id: adminId,
          paid_at: new Date(),
          statement_notes: statementNotes || payout.statement_notes
        },
        conn
      );

      await conn.query(
        `INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details)
         VALUES (?, 'SELLER_PAYOUT_PAID', 'seller_payout', ?, ?)`,
        [
          adminId,
          String(payoutId),
          JSON.stringify({
            shopId: payout.shop_id,
            netPayoutAmount: payout.net_payout_amount,
            bankTransferRef
          })
        ]
      );

      return { success: true, payoutId };
    });
  }

  /**
   * Get seller payout overview and stats
   */
  static async getSellerPayoutOverview(shopId) {
    const payouts = await PayoutModel.findByShopId(shopId);
    const eligibleOrders = await PayoutModel.getEligibleOrdersForShop(shopId, 3);

    let totalPaidOut = 0;
    let pendingApprovalAmount = 0;

    for (const p of payouts) {
      if (p.status === 'paid') {
        totalPaidOut += parseFloat(p.net_payout_amount);
      } else if (p.status === 'pending_approval' || p.status === 'approved') {
        pendingApprovalAmount += parseFloat(p.net_payout_amount);
      }
    }

    let unbilledEligibleAmount = 0;
    for (const o of eligibleOrders) {
      unbilledEligibleAmount += o.net_amount;
    }

    return {
      payouts,
      eligibleOrders,
      totalPaidOut: totalPaidOut.toFixed(2),
      pendingApprovalAmount: pendingApprovalAmount.toFixed(2),
      unbilledEligibleAmount: unbilledEligibleAmount.toFixed(2)
    };
  }
}

module.exports = PayoutService;
