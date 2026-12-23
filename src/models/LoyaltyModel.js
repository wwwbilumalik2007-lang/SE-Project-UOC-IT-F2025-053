/**
 * Loyalty Account & Transaction Model (FR-62, BR-22, UC-21)
 * Tracks customer points balance and audit history.
 */

const { query } = require('../../config/database');

class LoyaltyModel {
  static async getOrCreateAccount(customerId, conn = null) {
    const executor = conn || { query };
    const rows = await executor.query(
      'SELECT * FROM loyalty_accounts WHERE customer_id = ? FOR UPDATE',
      [customerId]
    );
    const accounts = Array.isArray(rows[0]) ? rows[0] : rows;
    if (accounts && accounts.length > 0) {
      return accounts[0];
    }

    const insertResult = await executor.query(
      'INSERT INTO loyalty_accounts (customer_id, points_balance, lifetime_points_earned) VALUES (?, 0, 0)',
      [customerId]
    );
    const insertId = Array.isArray(insertResult) && insertResult[0] && insertResult[0].insertId !== undefined
      ? insertResult[0].insertId
      : insertResult.insertId;

    return { id: insertId, customer_id: customerId, points_balance: 0, lifetime_points_earned: 0 };
  }

  static async getTransactions(customerId, limit = 20) {
    return await query(
      `SELECT * FROM loyalty_transactions 
       WHERE customer_id = ? 
       ORDER BY created_at DESC, id DESC LIMIT ?`,
      [customerId, parseInt(limit, 10)]
    );
  }

  static async recordTransaction({ customerId, orderId, type, points, pointsAfter, description }, conn = null) {
    const executor = conn || { query };
    return await executor.query(
      `INSERT INTO loyalty_transactions (customer_id, order_id, type, points, points_after, description)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [customerId, orderId || null, type, points, pointsAfter, description]
    );
  }
}

module.exports = LoyaltyModel;
