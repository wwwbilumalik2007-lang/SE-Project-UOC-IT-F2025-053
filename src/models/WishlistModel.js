/**
 * Wishlist & Stock Alert Model (FR-57)
 */

const { query } = require('../../config/database');
const NotificationModel = require('./NotificationModel');

class WishlistModel {
  /**
   * Retrieve customer's wishlist items with product details
   */
  static async getUserWishlist(customerId) {
    return await query(
      `SELECT w.id as wishlist_id, w.created_at as saved_at,
              p.id as product_id, p.name, p.slug, p.price, p.sale_price, p.stock_qty, p.image_url, p.is_active,
              s.id as shop_id, s.name as shop_name
       FROM wishlists w
       JOIN products p ON w.product_id = p.id
       JOIN shops s ON p.shop_id = s.id
       WHERE w.customer_id = ?
       ORDER BY w.created_at DESC`,
      [customerId]
    );
  }

  /**
   * Check if a product is in customer's wishlist
   */
  static async isInWishlist(customerId, productId) {
    if (!customerId || !productId) return false;
    const rows = await query(
      'SELECT id FROM wishlists WHERE customer_id = ? AND product_id = ?',
      [customerId, productId]
    );
    return rows.length > 0;
  }

  /** Product ids this customer has saved (fills the hearts on the catalog) */
  static async getProductIds(customerId) {
    const rows = await query('SELECT product_id FROM wishlists WHERE customer_id = ?', [customerId]);
    return rows.map(r => r.product_id);
  }

  /**
   * Toggle item in wishlist (add if missing, remove if present)
   */
  static async toggleWishlist(customerId, productId) {
    const exists = await this.isInWishlist(customerId, productId);
    if (exists) {
      await query('DELETE FROM wishlists WHERE customer_id = ? AND product_id = ?', [customerId, productId]);
      return { added: false };
    } else {
      await query('INSERT INTO wishlists (customer_id, product_id) VALUES (?, ?)', [customerId, productId]);
      return { added: true };
    }
  }

  /**
   * Remove item from wishlist
   */
  static async remove(customerId, productId) {
    await query('DELETE FROM wishlists WHERE customer_id = ? AND product_id = ?', [customerId, productId]);
  }

  /**
   * Subscribe to back-in-stock or price-drop alert (FR-57)
   */
  static async subscribeAlert({ customerId, productId, alertType = 'back_in_stock', targetPrice = null }) {
    await query(
      `INSERT INTO stock_alerts (customer_id, product_id, alert_type, target_price, is_notified)
       VALUES (?, ?, ?, ?, 0)
       ON DUPLICATE KEY UPDATE alert_type = VALUES(alert_type), target_price = VALUES(target_price), is_notified = 0`,
      [customerId, productId, alertType, targetPrice]
    );
    return { success: true };
  }

  /**
   * Check and notify pending alerts on inventory or price update
   */
  static async checkAndNotifyAlerts(productId, currentStock, currentPrice) {
    // 1. Check back-in-stock alerts if stock > 0
    if (currentStock > 0) {
      const stockAlerts = await query(
        `SELECT sa.id, sa.customer_id, p.name as product_name, p.slug
         FROM stock_alerts sa
         JOIN products p ON sa.product_id = p.id
         WHERE sa.product_id = ? AND sa.alert_type = 'back_in_stock' AND sa.is_notified = 0`,
        [productId]
      );

      for (const alert of stockAlerts) {
        await NotificationModel.create({
          userId: alert.customer_id,
          title: 'Item Back in Stock!',
          message: `Good news! "${alert.product_name}" is back in stock. Order now before it runs out!`,
          link: `/products/${alert.slug}`,
          type: 'stock_alert'
        });
        await query('UPDATE stock_alerts SET is_notified = 1, notified_at = NOW() WHERE id = ?', [alert.id]);
      }
    }

    // 2. Check price-drop alerts
    if (currentPrice !== undefined && currentPrice !== null) {
      const priceAlerts = await query(
        `SELECT sa.id, sa.customer_id, sa.target_price, p.name as product_name, p.slug
         FROM stock_alerts sa
         JOIN products p ON sa.product_id = p.id
         WHERE sa.product_id = ? AND sa.alert_type = 'price_drop' AND sa.is_notified = 0
           AND (sa.target_price IS NULL OR ? <= sa.target_price)`,
        [productId, currentPrice]
      );

      for (const alert of priceAlerts) {
        await NotificationModel.create({
          userId: alert.customer_id,
          title: 'Price Drop Alert!',
          message: `Price drop on "${alert.product_name}"! Now available for Rs. ${parseFloat(currentPrice).toFixed(2)}.`,
          link: `/products/${alert.slug}`,
          type: 'price_drop'
        });
        await query('UPDATE stock_alerts SET is_notified = 1, notified_at = NOW() WHERE id = ?', [alert.id]);
      }
    }
  }
}

module.exports = WishlistModel;