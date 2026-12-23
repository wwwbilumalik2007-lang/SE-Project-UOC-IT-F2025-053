/**
 * Refund Model (FR-48, BR-16, BR-27)
 * Database queries for order refunds and return compensation.
 */

const { query } = require('../../config/database');

class RefundModel {
  static async create(data, conn = null) {
    const executor = conn || { query };
    const sql = `
      INSERT INTO refunds (
        order_id, payment_id, customer_id, amount, refund_method,
        status, reason, gateway_refund_ref, processed_by_admin_id, processed_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;
    const params = [
      data.order_id,
      data.payment_id || null,
      data.customer_id,
      data.amount,
      data.refund_method || 'store_wallet',
      data.status || 'pending',
      data.reason,
      data.gateway_refund_ref || null,
      data.processed_by_admin_id || null,
      data.processed_at || null
    ];
    const result = await executor.query(sql, params);
    return Array.isArray(result) && result[0] && result[0].insertId !== undefined
      ? result[0].insertId
      : result.insertId;
  }

  static async findById(id) {
    const rows = await query(
      `SELECT r.*, o.order_number, u.name as customer_name, u.email as customer_email
       FROM refunds r
       JOIN orders o ON r.order_id = o.id
       JOIN users u ON r.customer_id = u.id
       WHERE r.id = ?`,
      [id]
    );
    return rows[0] || null;
  }

  static async findByOrderId(orderId) {
    return await query(
      `SELECT * FROM refunds WHERE order_id = ? ORDER BY created_at DESC`,
      [orderId]
    );
  }

  static async findByCustomerId(customerId) {
    return await query(
      `SELECT r.*, o.order_number
       FROM refunds r
       JOIN orders o ON r.order_id = o.id
       WHERE r.customer_id = ?
       ORDER BY r.created_at DESC`,
      [customerId]
    );
  }

  static async getAll(limit = 100) {
    return await query(
      `SELECT r.*, o.order_number, u.name as customer_name, u.email as customer_email,
              admin.name as processed_by_name
       FROM refunds r
       JOIN orders o ON r.order_id = o.id
       JOIN users u ON r.customer_id = u.id
       LEFT JOIN users admin ON r.processed_by_admin_id = admin.id
       ORDER BY r.created_at DESC LIMIT ?`,
      [parseInt(limit, 10)]
    );
  }

  static async getTotalRefundedForOrder(orderId, conn = null) {
    const executor = conn || { query };
    const rows = await executor.query(
      `SELECT COALESCE(SUM(amount), 0) AS total_refunded 
       FROM refunds 
       WHERE order_id = ? AND status IN ('approved', 'processed')`,
      [orderId]
    );
    const result = Array.isArray(rows[0]) ? rows[0][0] : rows[0];
    return parseFloat(result ? result.total_refunded : 0);
  }

  static async updateStatus(id, status, details = {}, conn = null) {
    const executor = conn || { query };
    return await executor.query(
      `UPDATE refunds 
       SET status = ?,
           processed_by_admin_id = COALESCE(?, processed_by_admin_id),
           gateway_refund_ref = COALESCE(?, gateway_refund_ref),
           processed_at = COALESCE(?, processed_at)
       WHERE id = ?`,
      [
        status,
        details.processed_by_admin_id || null,
        details.gateway_refund_ref || null,
        details.processed_at || new Date(),
        id
      ]
    );
  }
}

module.exports = RefundModel;
