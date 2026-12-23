/**
 * Unpaid Online Order Expiry Worker (FR-47, BR-14)
 * Automatically cancels orders remaining unpaid for 30 minutes and releases reserved inventory.
 */

const { transaction, query } = require('../../config/database');
const { ORDER_STATUS } = require('../../config/constants');
const AuditModel = require('../models/AuditModel');

class PaymentExpiryWorker {
  /**
   * Scans for expired unpaid orders and cancels them releasing stock
   * @returns {Promise<{ expiredCount: number, expiredOrders: string[] }>}
   */
  static async processExpiredOrders() {
    const expiredOrders = [];

    // Find orders eligible for auto-cancellation
    const candidateOrders = await query(
      `SELECT id, order_number, customer_id 
       FROM orders 
       WHERE status = ? AND payment_expires_at IS NOT NULL AND payment_expires_at < NOW()`,
      [ORDER_STATUS.AWAITING_PAYMENT]
    );

    for (const ord of candidateOrders) {
      try {
        await transaction(async (conn) => {
          // Lock order row
          const [orderRows] = await conn.query(
            'SELECT id, order_number, status FROM orders WHERE id = ? FOR UPDATE',
            [ord.id]
          );

          if (!orderRows.length || orderRows[0].status !== ORDER_STATUS.AWAITING_PAYMENT) {
            return;
          }

          // 1. Release reserved stock back to products
          const [items] = await conn.query(
            'SELECT product_id, quantity FROM order_items WHERE order_id = ?',
            [ord.id]
          );

          for (const item of items) {
            await conn.query(
              'UPDATE products SET stock_qty = stock_qty + ? WHERE id = ?',
              [item.quantity, item.product_id]
            );
          }

          // 2. Mark order as payment_expired
          await conn.query(
            `UPDATE orders 
             SET status = ?, cancellation_reason = 'Cancelled automatically due to 30 minutes unpaid expiration', cancelled_at = NOW() 
             WHERE id = ?`,
            [ORDER_STATUS.PAYMENT_EXPIRED, ord.id]
          );

          // 3. Status history
          await conn.query(
            `INSERT INTO order_status_history (order_id, old_status, new_status, notes, changed_by_user_id)
             VALUES (?, 'awaiting_payment', 'payment_expired', 'Auto-cancelled: Unpaid after 30 minutes. Stock restored.', ?)`,
            [ord.id, ord.customer_id]
          );

          // 4. Audit log
          await conn.query(
            `INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details)
             VALUES (?, 'UNPAID_ORDER_EXPIRED', 'order', ?, ?)`,
            [ord.customer_id, String(ord.id), JSON.stringify({ orderNumber: ord.order_number, reason: '30_min_timeout' })]
          );

          expiredOrders.push(ord.order_number);
          console.log(`[PaymentExpiryWorker] Auto-expired unpaid order #${ord.order_number} and restored inventory.`);
        });
      } catch (err) {
        console.error(`[PaymentExpiryWorker] Error expiring order #${ord.order_number}:`, err.message);
      }
    }

    return {
      expiredCount: expiredOrders.length,
      expiredOrders
    };
  }

  static async cancelExpiredOrders() {
    const res = await this.processExpiredOrders();
    return res.expiredCount;
  }

  /**
   * Starts periodic polling worker (e.g. checks every 60 seconds)
   */
  static startScheduler(intervalMs = 60000) {
    console.log(`[PaymentExpiryWorker] Unpaid order auto-expiry worker started (interval: ${intervalMs / 1000}s).`);
    setInterval(async () => {
      try {
        await PaymentExpiryWorker.processExpiredOrders();
      } catch (e) {
        console.error('[PaymentExpiryWorker] Scheduler error:', e.message);
      }
    }, intervalMs);
  }
}

module.exports = PaymentExpiryWorker;
