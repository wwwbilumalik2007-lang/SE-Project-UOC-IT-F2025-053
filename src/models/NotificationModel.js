/**
 * Notification Model
 * User notifications & unread tracking (FR-26, FR-38, FR-74)
 */

const { query } = require('../../config/database');

class NotificationModel {
  static async create({ userId, title, message, channel = 'app', linkUrl = null }) {
    const result = await query(
      `INSERT INTO notifications (user_id, title, message, channel, link_url)
       VALUES (?, ?, ?, ?, ?)`,
      [userId, title.trim(), message.trim(), channel, linkUrl]
    );
    return result.insertId;
  }

  /**
   * Notify the seller(s) of an order. Works for a single-shop order and for each
   * sub-order of a multi-shop master order. Never throws, so a notification
   * problem can never break order placement.
   * @param conn   optional transaction connection
   * @param buildMessage (row) => message text for that seller
   */
  static async notifySellersOfOrder(conn, orderId, title, buildMessage) {
    try {
      const run = async (sql, params) => {
        const res = conn ? await conn.query(sql, params) : await query(sql, params);
        return conn ? res[0] : res;
      };
      const rows = await run(
        `SELECT o.id, o.order_number, o.total_amount, o.payment_method, o.delivery_time_slot,
                o.shipping_city, s.seller_id
         FROM orders o
         JOIN shops s ON s.id = o.shop_id
         WHERE o.id = ? OR o.parent_order_id = ?`,
        [orderId, orderId]
      );
      for (const r of rows) {
        await run(
          `INSERT INTO notifications (user_id, title, message, channel, link_url)
           VALUES (?, ?, ?, 'app', ?)`,
          [r.seller_id, title, buildMessage(r), `/seller/orders/${r.id}`]
        );
      }
    } catch (err) {
      console.warn('[NotificationModel] Could not notify seller:', err.message);
    }
  }

  static async findForUser(notificationId, userId) {
    const rows = await query(
      'SELECT * FROM notifications WHERE id = ? AND user_id = ?',
      [notificationId, userId]
    );
    return rows[0] || null;
  }

  static async getUserNotifications(userId, limit = 20) {
    return await query(
      `SELECT * FROM notifications 
       WHERE user_id = ? 
       ORDER BY created_at DESC LIMIT ?`,
      [userId, parseInt(limit, 10)]
    );
  }

  static async getUnreadCount(userId) {
    const rows = await query(
      'SELECT COUNT(*) as count FROM notifications WHERE user_id = ? AND is_read = 0',
      [userId]
    );
    return rows[0].count || 0;
  }

  static async markAsRead(notificationId, userId) {
    return await query(
      'UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?',
      [notificationId, userId]
    );
  }

  static async markAllAsRead(userId) {
    return await query('UPDATE notifications SET is_read = 1 WHERE user_id = ?', [userId]);
  }
}

module.exports = NotificationModel;
