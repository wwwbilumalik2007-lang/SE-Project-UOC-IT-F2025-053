/**
 * Saved Payment Methods Model (FR-50, BR-15)
 * Stores only tokenized references and masked labels. Never stores card numbers or CVV.
 */

const { query } = require('../../config/database');

class SavedPaymentModel {
  static async getByCustomerId(customerId) {
    return await query(
      `SELECT * FROM saved_payment_methods 
       WHERE customer_id = ? 
       ORDER BY is_default DESC, id DESC`,
      [customerId]
    );
  }

  static async findById(id, customerId) {
    const rows = await query(
      'SELECT * FROM saved_payment_methods WHERE id = ? AND customer_id = ?',
      [id, customerId]
    );
    return rows[0] || null;
  }

  static async create({ customer_id, method_type, gateway_token, display_label, expiry_info = null, is_default = 0 }) {
    if (is_default) {
      await query('UPDATE saved_payment_methods SET is_default = 0 WHERE customer_id = ?', [customer_id]);
    }

    const result = await query(
      `INSERT INTO saved_payment_methods (customer_id, method_type, gateway_token, display_label, expiry_info, is_default)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [customer_id, method_type, gateway_token, display_label, expiry_info, is_default ? 1 : 0]
    );
    return result.insertId;
  }

  static async delete(id, customerId) {
    return await query(
      'DELETE FROM saved_payment_methods WHERE id = ? AND customer_id = ?',
      [id, customerId]
    );
  }
}

module.exports = SavedPaymentModel;
