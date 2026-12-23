/**
 * Payment Model
 * Manages payment ledger entries and idempotency verification (FR-44, FR-46, NFR-16).
 */

const { query } = require('../../config/database');

class PaymentModel {
  static async create({ order_id, customer_id, payment_method, amount, status = 'pending', gateway_reference = null, idempotency_key, failure_reason = null }, conn = null) {
    const executor = conn || { query };
    const result = await executor.query(
      `INSERT INTO payments (order_id, customer_id, payment_method, amount, status, gateway_reference, idempotency_key, failure_reason)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [order_id, customer_id, payment_method, amount, status, gateway_reference, idempotency_key, failure_reason]
    );
    const insertId = Array.isArray(result) && result[0] && result[0].insertId !== undefined ? result[0].insertId : result.insertId;
    return insertId;
  }

  static async findById(id) {
    const rows = await query('SELECT * FROM payments WHERE id = ?', [id]);
    return rows[0] || null;
  }

  static async findByOrderId(orderId) {
    const rows = await query('SELECT * FROM payments WHERE order_id = ? ORDER BY id DESC', [orderId]);
    return rows;
  }

  static async findLatestByOrderId(orderId) {
    const rows = await query('SELECT * FROM payments WHERE order_id = ? ORDER BY id DESC LIMIT 1', [orderId]);
    return rows[0] || null;
  }

  static async findByIdempotencyKey(key) {
    const rows = await query('SELECT * FROM payments WHERE idempotency_key = ?', [key]);
    return rows[0] || null;
  }

  static async updateStatus(id, { status, gateway_reference = null, failure_reason = null, paid_at = null }, conn = null) {
    const executor = conn || { query };
    return await executor.query(
      `UPDATE payments 
       SET status = ?, 
           gateway_reference = COALESCE(?, gateway_reference), 
           failure_reason = COALESCE(?, failure_reason), 
           paid_at = COALESCE(?, paid_at),
           updated_at = NOW() 
       WHERE id = ?`,
      [status, gateway_reference, failure_reason, paid_at, id]
    );
  }

  static async getAll(filter = {}) {
    let sql = `
      SELECT p.*, o.order_number, u.name as customer_name, u.email as customer_email, s.name as shop_name
      FROM payments p
      JOIN orders o ON p.order_id = o.id
      JOIN users u ON p.customer_id = u.id
      JOIN shops s ON o.shop_id = s.id
      WHERE 1=1
    `;
    const params = [];
    if (filter.status) {
      sql += ' AND p.status = ?';
      params.push(filter.status);
    }
    if (filter.payment_method) {
      sql += ' AND p.payment_method = ?';
      params.push(filter.payment_method);
    }
    sql += ' ORDER BY p.created_at DESC';
    return await query(sql, params);
  }
}

module.exports = PaymentModel;
