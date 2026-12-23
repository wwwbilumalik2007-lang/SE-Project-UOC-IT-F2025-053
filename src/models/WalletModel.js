/**
 * Store Wallet & Transaction Model (FR-49, BR-20)
 * Manages customer internal wallet records and double-entry transaction history.
 */

const { query } = require('../../config/database');

class WalletModel {
  static async getOrCreate(userId, conn = null) {
    const executor = conn || { query };
    const rows = await executor.query('SELECT * FROM wallets WHERE user_id = ? FOR UPDATE', [userId]);
    const wallets = Array.isArray(rows[0]) ? rows[0] : rows;

    if (wallets && wallets.length > 0) {
      return wallets[0];
    }

    const insertResult = await executor.query('INSERT INTO wallets (user_id, balance) VALUES (?, 0.00)', [userId]);
    const insertId = Array.isArray(insertResult) && insertResult[0] && insertResult[0].insertId !== undefined
      ? insertResult[0].insertId
      : insertResult.insertId;

    return { id: insertId, user_id: userId, balance: 0.00 };
  }

  static async getTransactions(userId, limit = 50) {
    return await query(
      `SELECT * FROM wallet_transactions 
       WHERE user_id = ? 
       ORDER BY created_at DESC, id DESC LIMIT ?`,
      [userId, parseInt(limit, 10)]
    );
  }

  static async recordTransaction({ walletId, userId, type, amount, balanceAfter, referenceId, description }, conn = null) {
    const executor = conn || { query };
    const result = await executor.query(
      `INSERT INTO wallet_transactions (wallet_id, user_id, type, amount, balance_after, reference_id, description)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [walletId, userId, type, amount, balanceAfter, referenceId || null, description]
    );
    return Array.isArray(result) && result[0] && result[0].insertId !== undefined ? result[0].insertId : result.insertId;
  }
}

module.exports = WalletModel;
