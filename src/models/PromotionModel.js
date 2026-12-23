/**
 * Promotion & Flash Sale Model (FR-68, BR-28)
 */

const { query } = require('../../config/database');

class PromotionModel {
  /**
   * Get all currently running active flash sales and promotions
   */
  static async getActivePromotions(limit = 10) {
    return await query(
      `SELECT pr.*, 
              p.name as product_name, p.slug as product_slug, p.price as original_price,
              p.image_url as product_image, p.stock_qty,
              s.name as shop_name, s.slug as shop_slug
       FROM promotions pr
       JOIN products p ON pr.product_id = p.id
       JOIN shops s ON p.shop_id = s.id
       WHERE pr.is_active = 1 
         AND NOW() BETWEEN pr.start_time AND pr.end_time
       ORDER BY pr.created_at DESC
       LIMIT ?`,
      [limit]
    );
  }

  /**
   * Get promotions for a specific shop
   */
  static async getByShop(shopId) {
    return await query(
      `SELECT pr.*, p.name as product_name, p.price as original_price
       FROM promotions pr
       JOIN products p ON pr.product_id = p.id
       WHERE pr.shop_id = ?
       ORDER BY pr.created_at DESC`,
      [shopId]
    );
  }

  /**
   * Create a flash sale promotion (BR-28: sale price must be lower than original price)
   */
  static async create({ shopId, productId, title, salePrice, startTime, endTime, bannerImageUrl = null }) {
    const [products] = await query('SELECT price FROM products WHERE id = ?', [productId]);
    if (!products.length) throw new Error('Product not found.');

    const originalPrice = parseFloat(products[0].price);
    const promoPrice = parseFloat(salePrice);

    if (promoPrice >= originalPrice) {
      throw new Error(`Promotional price (Rs. ${promoPrice}) must be lower than regular price (Rs. ${originalPrice}).`);
    }

    const [result] = await query(
      `INSERT INTO promotions (shop_id, product_id, title, sale_price, start_time, end_time, banner_image_url, is_active)
       VALUES (?, ?, ?, ?, ?, ?, ?, 1)`,
      [shopId || null, productId, title.trim(), promoPrice, startTime, endTime, bannerImageUrl]
    );

    // Apply sale price and featured flag to product
    await query(
      'UPDATE products SET sale_price = ?, is_featured = 1 WHERE id = ?',
      [promoPrice, productId]
    );

    return result.insertId;
  }

  /**
   * Deactivate a promotion and restore product regular price
   */
  static async deactivate(id) {
    const rows = await query('SELECT product_id FROM promotions WHERE id = ?', [id]);
    if (rows.length) {
      await query('UPDATE promotions SET is_active = 0 WHERE id = ?', [id]);
      await query('UPDATE products SET sale_price = NULL WHERE id = ?', [rows[0].product_id]);
    }
  }
}

module.exports = PromotionModel;