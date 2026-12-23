/**
 * Return Request Model
 * Handles 3-day post-delivery customer return requests & admin decisions (FR-31, FR-32, BR-10)
 */

const { query } = require('../../config/database');

class ReturnModel {
  static async findByOrderId(orderId) {
    const rows = await query('SELECT * FROM return_requests WHERE order_id = ?', [orderId]);
    return rows[0] || null;
  }

  static async findById(id) {
    const rows = await query(
      `SELECT r.*, o.order_number, o.delivered_at, o.total_amount,
              c.name as customer_name, c.email as customer_email,
              s.name as shop_name
       FROM return_requests r
       JOIN orders o ON r.order_id = o.id
       JOIN users c ON r.customer_id = c.id
       JOIN shops s ON o.shop_id = s.id
       WHERE r.id = ?`,
      [id]
    );
    return rows[0] || null;
  }

  static async create({ order_id, customer_id, reason, details, returnPhotos = null }) {
    const photosJson = returnPhotos ? JSON.stringify(returnPhotos) : null;
    const result = await query(
      `INSERT INTO return_requests (order_id, customer_id, reason, details, decision, return_photos)
       VALUES (?, ?, ?, ?, 'pending', ?)`,
      [order_id, customer_id, reason.trim(), details.trim(), photosJson]
    );
    return result.insertId;
  }

  static async getAll(decisionFilter = null) {
    let sql = `
      SELECT r.*, o.order_number, o.delivered_at, o.total_amount,
             c.name as customer_name, s.name as shop_name
      FROM return_requests r
      JOIN orders o ON r.order_id = o.id
      JOIN users c ON r.customer_id = c.id
      JOIN shops s ON o.shop_id = s.id
      WHERE 1=1
    `;
    const params = [];

    if (decisionFilter) {
      sql += ' AND r.decision = ?';
      params.push(decisionFilter);
    }

    sql += ' ORDER BY r.created_at DESC';
    return await query(sql, params);
  }

  static async updateDecision(id, decision, adminNotes, adminId) {
    return await query(
      `UPDATE return_requests 
       SET decision = ?, admin_notes = ?, decided_by_admin_id = ?, decided_at = NOW() 
       WHERE id = ?`,
      [decision, adminNotes, adminId, id]
    );
  }
}

module.exports = ReturnModel;
