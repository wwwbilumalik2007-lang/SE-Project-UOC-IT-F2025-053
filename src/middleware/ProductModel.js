/**
 * Product Model
 * Handles catalog browsing, searching, filtering, and stock adjustments (FR-2, FR-3, FR-12, FR-13)
 */

const { query } = require('../../config/database');

class ProductModel {
  static async findById(id) {
    const rows = await query(
      `SELECT p.*, s.name as shop_name, s.slug as shop_slug, s.address as shop_address, 
              s.phone as shop_phone, s.avg_rating as shop_rating, c.name as category_name, c.slug as category_slug,
              pr.product_rating, COALESCE(pr.review_count, 0) AS review_count
       FROM products p
       JOIN shops s ON p.shop_id = s.id
       JOIN categories c ON p.category_id = c.id
       LEFT JOIN (SELECT product_id, ROUND(AVG(rating), 1) AS product_rating, COUNT(*) AS review_count
                  FROM reviews WHERE is_hidden = 0 GROUP BY product_id) pr ON pr.product_id = p.id
       WHERE p.id = ?`,
      [id]
    );
    return rows[0] || null;
  }

  static async findBySlug(slug) {
    const rows = await query(
      `SELECT p.*, s.name as shop_name, s.slug as shop_slug, c.name as category_name
       FROM products p
       JOIN shops s ON p.shop_id = s.id
       JOIN categories c ON p.category_id = c.id
       WHERE p.slug = ?`,
      [slug]
    );
    return rows[0] || null;
  }

  /**
   * Search and filter catalog (FR-2, FR-3)
   */
  static async searchCatalog({ keyword, categoryId, shopId, minPrice, maxPrice, inStockOnly, onSaleOnly, sort = 'newest' }) {
    let sql = `
      SELECT p.*, s.name as shop_name, s.slug as shop_slug, s.avg_rating as shop_rating, c.name as category_name,
             pr.product_rating, COALESCE(pr.review_count, 0) AS review_count
      FROM products p
      JOIN shops s ON p.shop_id = s.id
      JOIN categories c ON p.category_id = c.id
      LEFT JOIN (SELECT product_id, ROUND(AVG(rating), 1) AS product_rating, COUNT(*) AS review_count
                  FROM reviews WHERE is_hidden = 0 GROUP BY product_id) pr ON pr.product_id = p.id
      WHERE p.is_active = 1 AND s.approval_status = 'approved'
        AND p.image_url IS NOT NULL AND p.image_url != '' AND p.image_url NOT LIKE '%default%'
    `;
    const params = [];

    if (keyword && keyword.trim()) {
      sql += ` AND (p.name LIKE ? OR p.description LIKE ? OR s.name LIKE ?)`;
      const kw = `%${keyword.trim()}%`;
      params.push(kw, kw, kw);
    }

    if (categoryId) {
      sql += ` AND p.category_id = ?`;
      params.push(categoryId);
    }

    if (shopId) {
      sql += ` AND p.shop_id = ?`;
      params.push(shopId);
    }

    if (minPrice) {
      sql += ` AND (COALESCE(p.sale_price, p.price) >= ?)`;
      params.push(parseFloat(minPrice));
    }

    if (maxPrice) {
      sql += ` AND (COALESCE(p.sale_price, p.price) <= ?)`;
      params.push(parseFloat(maxPrice));
    }

    if (inStockOnly) {
      sql += ` AND p.stock_qty > 0`;
    }

    if (onSaleOnly) {
      sql += ` AND p.sale_price IS NOT NULL AND p.sale_price < p.price`;
    }

    // Sorting
    switch (sort) {
      case 'price_low':
        sql += ` ORDER BY COALESCE(p.sale_price, p.price) ASC`;
        break;
      case 'price_high':
        sql += ` ORDER BY COALESCE(p.sale_price, p.price) DESC`;
        break;
      case 'rating':
        sql += ` ORDER BY COALESCE(pr.product_rating, 0) DESC, COALESCE(pr.review_count, 0) DESC, s.avg_rating DESC, p.created_at DESC`;
        break;
      case 'newest':
      default:
        sql += ` ORDER BY p.created_at DESC`;
        break;
    }

    return await query(sql, params);
  }

  static async getByShop(shopId) {
    return await query(
      `SELECT p.*, c.name as category_name
       FROM products p
       JOIN categories c ON p.category_id = c.id
       WHERE p.shop_id = ?
       ORDER BY p.created_at DESC`,
      [shopId]
    );
  }

  static async create(data) {
    const shop_id = data.shop_id || data.shopId;
    const category_id = data.category_id || data.categoryId;
    const name = data.name;
    const slug = data.slug;
    const description = data.description || '';
    const sku = data.sku || ('SKU-' + Date.now().toString().slice(-6) + '-' + Math.floor(100 + Math.random() * 900));
    const price = data.price;
    const sale_price = data.sale_price !== undefined ? data.sale_price : (data.salePrice !== undefined ? data.salePrice : null);
    const stock_qty = data.stock_qty !== undefined ? data.stock_qty : (data.stockQty !== undefined ? data.stockQty : 0);
    const low_stock_threshold = data.low_stock_threshold !== undefined ? data.low_stock_threshold : (data.lowStockThreshold || 5);
    const image_url = data.image_url || data.imageUrl || '/images/product-default.png';

    const result = await query(
      `INSERT INTO products (shop_id, category_id, name, slug, description, sku, price, sale_price, stock_qty, low_stock_threshold, image_url, is_active)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
      [shop_id, category_id, name.trim(), slug, description, sku.trim().toUpperCase(), price, sale_price || null, stock_qty, low_stock_threshold, image_url]
    );
    return result.insertId;
  }

  static async update(id, shopId, { category_id, name, slug, description, sku, price, sale_price, stock_qty, low_stock_threshold, image_url, is_active }) {
    return await query(
      `UPDATE products 
       SET category_id = ?, name = ?, slug = ?, description = ?, sku = ?, 
           price = ?, sale_price = ?, stock_qty = ?, low_stock_threshold = ?, 
           image_url = COALESCE(?, image_url), is_active = ?
       WHERE id = ? AND shop_id = ?`,
      [category_id, name.trim(), slug, description, sku.trim().toUpperCase(), price, sale_price || null, stock_qty, low_stock_threshold, image_url, is_active, id, shopId]
    );
  }

  static async updateStock(id, shopId, newQty) {
    return await query(
      'UPDATE products SET stock_qty = ? WHERE id = ? AND shop_id = ?',
      [newQty, id, shopId]
    );
  }

  static async delete(id, shopId) {
    return await query('DELETE FROM products WHERE id = ? AND shop_id = ?', [id, shopId]);
  }
}

module.exports = ProductModel;
