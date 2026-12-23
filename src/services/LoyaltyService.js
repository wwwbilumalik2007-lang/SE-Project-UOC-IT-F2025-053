/**
 * Loyalty Points Service (FR-62, BR-22, UC-21)
 * Enforces BR-22:
 * 1. 1 point for every Rs. 100 on delivered order items.
 * 2. 1 point = Re. 1 discount.
 * 3. At most 20% of the item total per order can be discounted using points.
 * 4. Deducts points on returns/refunds.
 */

const { transaction, query } = require('../../config/database');
const LoyaltyModel = require('../models/LoyaltyModel');

class LoyaltyService {
  static async getAccount(customerId) {
    const rows = await query('SELECT * FROM loyalty_accounts WHERE customer_id = ?', [customerId]);
    return rows[0] || { customer_id: customerId, points_balance: 0, lifetime_points_earned: 0 };
  }

  static async getTransactions(customerId, limit = 20) {
    return await LoyaltyModel.getTransactions(customerId, limit);
  }

  /**
   * Validate and calculate loyalty discount for checkout (BR-22)
   */
  static async calculateRedemption({ customerId, requestedPoints, subtotal }) {
    const pts = parseInt(requestedPoints || 0, 10);
    if (isNaN(pts) || pts <= 0) {
      return { pointsRedeemed: 0, discountAmount: 0.00 };
    }

    const account = await this.getAccount(customerId);
    const available = parseInt(account.points_balance || 0, 10);

    if (pts > available) {
      throw new Error(`Requested ${pts} points exceeds your available balance of ${available} points.`);
    }

    // BR-22: 1 point = Re. 1 discount, capped at max 20% of item subtotal
    const maxAllowedDiscount = parseFloat((parseFloat(subtotal) * 0.20).toFixed(2));
    const maxPointsAllowed = Math.floor(maxAllowedDiscount);

    const actualPoints = Math.min(pts, maxPointsAllowed);
    const discountAmount = parseFloat(actualPoints.toFixed(2));

    return {
      pointsRedeemed: actualPoints,
      discountAmount
    };
  }

  /**
   * Award loyalty points upon successful order delivery (BR-22)
   */
  static async awardPointsForOrder({ customerId, orderId, itemTotal, conn = null }) {
    const total = parseFloat(itemTotal || 0);
    const pointsToAward = Math.floor(total / 100); // 1 point per Rs. 100

    if (pointsToAward <= 0) return { awarded: 0 };

    const execute = async (c) => {
      const account = await LoyaltyModel.getOrCreateAccount(customerId, c);
      const newBalance = parseInt(account.points_balance, 10) + pointsToAward;
      const newLifetime = parseInt(account.lifetime_points_earned, 10) + pointsToAward;

      await c.query(
        'UPDATE loyalty_accounts SET points_balance = ?, lifetime_points_earned = ? WHERE id = ?',
        [newBalance, newLifetime, account.id]
      );

      await LoyaltyModel.recordTransaction({
        customerId,
        orderId,
        type: 'earned',
        points: pointsToAward,
        pointsAfter: newBalance,
        description: `Earned ${pointsToAward} loyalty points for Order #${orderId}`
      }, c);

      return { awarded: pointsToAward, newBalance };
    };

    if (conn) {
      return await execute(conn);
    } else {
      return await transaction(execute);
    }
  }

  /**
   * Deduct points redeemed at checkout
   */
  static async deductRedeemedPoints({ customerId, orderId, points, conn = null }) {
    const pts = parseInt(points, 10);
    if (isNaN(pts) || pts <= 0) return;

    const execute = async (c) => {
      const account = await LoyaltyModel.getOrCreateAccount(customerId, c);
      const currentBalance = parseInt(account.points_balance, 10);
      const newBalance = Math.max(0, currentBalance - pts);

      await c.query('UPDATE loyalty_accounts SET points_balance = ? WHERE id = ?', [newBalance, account.id]);

      await LoyaltyModel.recordTransaction({
        customerId,
        orderId,
        type: 'redeemed',
        points: -pts,
        pointsAfter: newBalance,
        description: `Redeemed ${pts} points for Rs. ${pts}.00 discount on Order #${orderId}`
      }, c);

      return { newBalance };
    };

    if (conn) {
      return await execute(conn);
    } else {
      return await transaction(execute);
    }
  }

  /**
   * Reverse earned points if order is returned or refunded (BR-22)
   */
  static async reverseEarnedPoints({ customerId, orderId, itemTotal, conn = null }) {
    const pointsToReverse = Math.floor(parseFloat(itemTotal) / 100);
    if (pointsToReverse <= 0) return;

    const execute = async (c) => {
      const account = await LoyaltyModel.getOrCreateAccount(customerId, c);
      const current = parseInt(account.points_balance, 10);
      const newBalance = Math.max(0, current - pointsToReverse);

      await c.query('UPDATE loyalty_accounts SET points_balance = ? WHERE id = ?', [newBalance, account.id]);

      await LoyaltyModel.recordTransaction({
        customerId,
        orderId,
        type: 'refund_reversed',
        points: -pointsToReverse,
        pointsAfter: newBalance,
        description: `Reversed ${pointsToReverse} points due to refund/return of Order #${orderId}`
      }, c);
    };

    if (conn) {
      return await execute(conn);
    } else {
      return await transaction(execute);
    }
  }
}

module.exports = LoyaltyService;
