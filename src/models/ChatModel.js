/**
 * Buyer-Seller In-App Chat Model (FR-64, BR-23)
 * Handles contextual messaging between Buyers and Sellers (linked to orders and products),
 * and admin dispute moderation threads.
 */

const { query } = require('../../config/database');
const NotificationModel = require('./NotificationModel');

class ChatModel {
  /**
   * Send a chat message
   */
  static async sendMessage({ senderId, receiverId, orderId = null, productId = null, message }) {
    if (!message || !message.trim()) {
      throw new Error('Message text cannot be empty.');
    }

    const [result] = await query(
      `INSERT INTO chat_messages (sender_id, receiver_id, order_id, product_id, message, is_read)
       VALUES (?, ?, ?, ?, ?, 0)`,
      [senderId, receiverId, orderId || null, productId || null, message.trim()]
    );

    // Notify receiver
    try {
      const senderRows = await query('SELECT name FROM users WHERE id = ?', [senderId]);
      const senderName = senderRows.length ? senderRows[0].name : 'User';
      const link = orderId ? `/chat/order/${orderId}` : `/chat/conversation/${senderId}`;

      await NotificationModel.create({
        userId: receiverId,
        title: `Message from ${senderName}`,
        message: message.trim().slice(0, 100),
        link,
        type: 'chat'
      });
    } catch (err) {
      console.error('Chat notification error:', err.message);
    }

    return result.insertId;
  }

  /**
   * Get all messages in a conversation between two users (optionally scoped to an order)
   */
  static async getConversation(userA, userB, orderId = null) {
    let sql = `
      SELECT cm.*, 
             s.name as sender_name, s.role as sender_role,
             r.name as receiver_name, r.role as receiver_role,
             o.order_number
      FROM chat_messages cm
      JOIN users s ON cm.sender_id = s.id
      JOIN users r ON cm.receiver_id = r.id
      LEFT JOIN orders o ON cm.order_id = o.id
      WHERE ((cm.sender_id = ? AND cm.receiver_id = ?) OR (cm.sender_id = ? AND cm.receiver_id = ?))
    `;
    const params = [userA, userB, userB, userA];

    if (orderId) {
      sql += ' AND cm.order_id = ?';
      params.push(orderId);
    }

    sql += ' ORDER BY cm.created_at ASC';
    return await query(sql, params);
  }

  /**
   * Get all conversation threads for a user's chat inbox
   */
  static async getUserThreads(userId) {
    return await query(
      `SELECT 
         CASE WHEN cm.sender_id = ? THEN cm.receiver_id ELSE cm.sender_id END as counterpart_id,
         u.name as counterpart_name,
         u.role as counterpart_role,
         sh.name as counterpart_shop_name,
         cm.order_id,
         o.order_number,
         cm.message as last_message,
         cm.created_at as last_message_at,
         (SELECT COUNT(*) FROM chat_messages unread 
          WHERE unread.receiver_id = ? AND unread.sender_id = u.id AND unread.is_read = 0) as unread_count
       FROM chat_messages cm
       JOIN (
         SELECT 
           MAX(id) as max_id
         FROM chat_messages
         WHERE sender_id = ? OR receiver_id = ?
         GROUP BY 
           CASE WHEN sender_id = ? THEN receiver_id ELSE sender_id END,
           COALESCE(order_id, 0)
       ) latest ON cm.id = latest.max_id
       JOIN users u ON u.id = (CASE WHEN cm.sender_id = ? THEN cm.receiver_id ELSE cm.sender_id END)
       LEFT JOIN shops sh ON sh.seller_id = u.id
       LEFT JOIN orders o ON cm.order_id = o.id
       ORDER BY cm.created_at DESC`,
      [userId, userId, userId, userId, userId, userId]
    );
  }

  /**
   * Mark incoming messages as read
   */
  static async markAsRead(userId, counterpartId, orderId = null) {
    let sql = 'UPDATE chat_messages SET is_read = 1 WHERE receiver_id = ? AND sender_id = ?';
    const params = [userId, counterpartId];

    if (orderId) {
      sql += ' AND order_id = ?';
      params.push(orderId);
    }

    await query(sql, params);
  }

  /**
   * Admin dispute & reported messages moderation view (FR-64)
   */
  static async getAllDisputeThreads() {
    return await query(
      `SELECT cm.*, 
              s.name as sender_name, s.role as sender_role,
              r.name as receiver_name, r.role as receiver_role,
              o.order_number, o.status as order_status,
              sh.name as shop_name
       FROM chat_messages cm
       JOIN users s ON cm.sender_id = s.id
       JOIN users r ON cm.receiver_id = r.id
       LEFT JOIN orders o ON cm.order_id = o.id
       LEFT JOIN shops sh ON o.shop_id = sh.id
       WHERE cm.order_id IS NOT NULL OR cm.is_reported = 1
       ORDER BY cm.created_at DESC
       LIMIT 100`
    );
  }
}

module.exports = ChatModel;