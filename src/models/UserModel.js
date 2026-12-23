/**
 * User Model
 * Data access for Customer, Seller, and Admin accounts
 */

const { query } = require('../../config/database');

class UserModel {
  static async findById(id) {
    const rows = await query('SELECT * FROM users WHERE id = ?', [id]);
    return rows[0] || null;
  }

  static async findByEmail(email) {
    const rows = await query('SELECT * FROM users WHERE email = ?', [email.trim().toLowerCase()]);
    return rows[0] || null;
  }

  static async findByPhone(phone) {
    const rows = await query('SELECT * FROM users WHERE phone = ?', [phone.trim()]);
    return rows[0] || null;
  }

  static async create({ name, email, phone, password_hash, role, language = 'en' }) {
    const result = await query(
      `INSERT INTO users (name, email, phone, password_hash, role, status, language, consent_date)
       VALUES (?, ?, ?, ?, ?, 'active', ?, NOW())`,
      [name.trim(), email.trim().toLowerCase(), phone.trim(), password_hash, role, language]
    );
    return result.insertId;
  }

  static async updateStatus(id, status) {
    return await query('UPDATE users SET status = ? WHERE id = ?', [status, id]);
  }

  static async updatePassword(id, password_hash) {
    return await query('UPDATE users SET password_hash = ?, failed_attempts = 0, lock_until = NULL WHERE id = ?', [password_hash, id]);
  }

  static async updateProfile(id, { name, phone, language }) {
    return await query(
      'UPDATE users SET name = ?, phone = ?, language = ? WHERE id = ?',
      [name.trim(), phone.trim(), language || 'en', id]
    );
  }

  static async getAll(filterRole = null) {
    if (filterRole) {
      return await query('SELECT id, name, email, phone, role, status, created_at FROM users WHERE role = ? ORDER BY created_at DESC', [filterRole]);
    }
    return await query('SELECT id, name, email, phone, role, status, created_at FROM users ORDER BY created_at DESC');
  }

  // Address helpers (FR-10)
  static async getAddresses(customerId) {
    return await query('SELECT * FROM customer_addresses WHERE customer_id = ? ORDER BY is_default DESC, id DESC', [customerId]);
  }

  static async addAddress(customerId, { recipient_name, phone, address_line, city = 'Chakwal', landmark, is_default = 0 }) {
    if (is_default) {
      await query('UPDATE customer_addresses SET is_default = 0 WHERE customer_id = ?', [customerId]);
    }
    const result = await query(
      `INSERT INTO customer_addresses (customer_id, recipient_name, phone, address_line, city, landmark, is_default)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [customerId, recipient_name, phone, address_line, city, landmark || null, is_default ? 1 : 0]
    );
    return result.insertId;
  }
}

module.exports = UserModel;
