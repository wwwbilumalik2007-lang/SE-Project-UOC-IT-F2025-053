/**
 * Wallet Service
 * Enforces FR-49 and BR-20: Wallet balance can never be negative.
 * Handles atomic top-ups, order payments, and instant refund credits.
 */

const { transaction, query } = require('../../config/database');
const WalletModel = require('../models/WalletModel');
const AuditModel = require('../models/AuditModel');

class WalletService {
  static async getWallet(userId) {
    const rows = await query('SELECT * FROM wallets WHERE user_id = ?', [userId]);
    return rows[0] || null;
  }

  static async getTransactions(userId, limit = 50) {
    return await WalletModel.getTransactions(userId, limit);
  }

  /**
   * Top-up customer wallet (FR-49)
   */
  static async topUp({ userId, amount, referenceId = null }) {
    const topUpAmount = parseFloat(amount);
    if (isNaN(topUpAmount) || topUpAmount <= 0) {
      throw new Error('Top-up amount must be a positive number.');
    }

    return await transaction(async (conn) => {
      const wallet = await WalletModel.getOrCreate(userId, conn);
      const newBalance = parseFloat((parseFloat(wallet.balance) + topUpAmount).toFixed(2));

      await conn.query('UPDATE wallets SET balance = ? WHERE id = ?', [newBalance, wallet.id]);

      const transId = await WalletModel.recordTransaction({
        walletId: wallet.id,
        userId,
        type: 'top_up',
        amount: topUpAmount,
        balanceAfter: newBalance,
        referenceId: referenceId || `TOPUP-${Date.now()}`,
        description: `Funds added to Store Wallet (+Rs. ${topUpAmount.toFixed(2)})`
      }, conn);

      await conn.query(
        `INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details)
         VALUES (?, 'WALLET_TOPUP', 'wallet', ?, ?)`,
        [userId, String(wallet.id), JSON.stringify({ amount: topUpAmount, newBalance })]
      );

      return { success: true, newBalance, transactionId: transId };
    });
  }

  /**
   * Debit customer wallet for checkout (BR-20: Balance can NEVER fall below zero)
   */
  static async debit({ userId, amount, referenceId, description, conn = null }) {
    const debitAmount = parseFloat(amount);
    if (isNaN(debitAmount) || debitAmount <= 0) {
      throw new Error('Debit amount must be positive.');
    }

    const executor = async (c) => {
      const wallet = await WalletModel.getOrCreate(userId, c);
      const currentBalance = parseFloat(wallet.balance);

      if (currentBalance < debitAmount) {
        throw new Error(`Insufficient wallet balance. Available: Rs. ${currentBalance.toFixed(2)}, Required: Rs. ${debitAmount.toFixed(2)}.`);
      }

      const newBalance = parseFloat((currentBalance - debitAmount).toFixed(2));
      await c.query('UPDATE wallets SET balance = ? WHERE id = ?', [newBalance, wallet.id]);

      const transId = await WalletModel.recordTransaction({
        walletId: wallet.id,
        userId,
        type: 'order_payment',
        amount: debitAmount,
        balanceAfter: newBalance,
        referenceId,
        description: description || `Payment for order ${referenceId}`
      }, c);

      return { success: true, newBalance, transactionId: transId };
    };

    if (conn) {
      return await executor(conn);
    } else {
      return await transaction(executor);
    }
  }

  /**
   * Credit customer wallet (e.g. For instant refund)
   */
  static async credit({ userId, amount, referenceId, description, conn = null }) {
    const creditAmount = parseFloat(amount);
    if (isNaN(creditAmount) || creditAmount <= 0) {
      throw new Error('Credit amount must be positive.');
    }

    const executor = async (c) => {
      const wallet = await WalletModel.getOrCreate(userId, c);
      const newBalance = parseFloat((parseFloat(wallet.balance) + creditAmount).toFixed(2));

      await c.query('UPDATE wallets SET balance = ? WHERE id = ?', [newBalance, wallet.id]);

      const transId = await WalletModel.recordTransaction({
        walletId: wallet.id,
        userId,
        type: 'order_refund',
        amount: creditAmount,
        balanceAfter: newBalance,
        referenceId,
        description: description || `Refund credit for order ${referenceId}`
      }, c);

      return { success: true, newBalance, transactionId: transId };
    };

    if (conn) {
      return await executor(conn);
    } else {
      return await transaction(executor);
    }
  }
}

module.exports = WalletService;
