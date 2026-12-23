/**
 * Product Variant Model (FR-59)
 * Handles size, color, pack size, and unit variants with individual SKU, price, and stock.
 */

const { query } = require('../../config/database');

class ProductVariantModel {
  static async getByProductId(productId) {
    return await query(
      `SELECT * FROM product_variants 
       WHERE product_id = ? AND is_active = 1 
       ORDER BY price ASC`,
      [productId]
    );
  }

  static async findById(id) {
    const rows = await query('SELECT * FROM product_variants WHERE id = ?', [id]);
    return rows[0] || null;
  }

  static async create({ productId, variantName, sku, price, stockQty = 0 }) {
    const [result] = await query(
      `INSERT INTO product_variants (product_id, variant_name, sku, price, stock_qty, is_active)
       VALUES (?, ?, ?, ?, ?, 1)`,
      [productId, variantName, sku, price, stockQty]
    );

    // Ensure parent product is marked as has_variants = 1
    await query('UPDATE products SET has_variants = 1 WHERE id = ?', [productId]);

    return result.insertId;
  }

  static async update(id, { variantName, sku, price, stockQty, isActive }) {
    await query(
      `UPDATE product_variants 
       SET variant_name = COALESCE(?, variant_name),
           sku = COALESCE(?, sku),
           price = COALESCE(?, price),
           stock_qty = COALESCE(?, stock_qty),
           is_active = COALESCE(?, is_active)
       WHERE id = ?`,
      [variantName, sku, price, stockQty, isActive, id]
    );
  }

  static async delete(id, productId) {
    await query('DELETE FROM product_variants WHERE id = ?', [id]);
    const remaining = await this.getByProductId(productId);
    if (remaining.length === 0) {
      await query('UPDATE products SET has_variants = 0 WHERE id = ?', [productId]);
    }
  }

  static async deductStock(variantId, qty, conn = null) {
    const executor = conn || { query };
    await executor.query(
      'UPDATE product_variants SET stock_qty = stock_qty - ? WHERE id = ?',
      [qty, variantId]
    );
  }

  static async restoreStock(variantId, qty, conn = null) {
    const executor = conn || { query };
    await executor.query(
      'UPDATE product_variants SET stock_qty = stock_qty + ? WHERE id = ?',
      [qty, variantId]
    );
  }
}

module.exports = ProductVariantModel;