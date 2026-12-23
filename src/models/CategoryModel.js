/**
 * Category Model
 * Category classification managed by Admin (FR-35)
 */

const { query } = require('../../config/database');

class CategoryModel {
  static async getAll(activeOnly = true) {
    const sql = activeOnly
      ? 'SELECT * FROM categories WHERE is_active = 1 ORDER BY name ASC'
      : 'SELECT * FROM categories ORDER BY name ASC';
    return await query(sql);
  }

  static async findById(id) {
    const rows = await query('SELECT * FROM categories WHERE id = ?', [id]);
    return rows[0] || null;
  }

  static async findBySlug(slug) {
    const rows = await query('SELECT * FROM categories WHERE slug = ?', [slug]);
    return rows[0] || null;
  }

  static async create({ name, slug, description, image_url, commission_rate = 5.00 }) {
    const result = await query(
      `INSERT INTO categories (name, slug, description, image_url, commission_rate)
       VALUES (?, ?, ?, ?, ?)`,
      [name.trim(), slug, description || '', image_url || null, commission_rate]
    );
    return result.insertId;
  }

  static async update(id, { name, slug, description, image_url, commission_rate, is_active }) {
    return await query(
      `UPDATE categories 
       SET name = ?, slug = ?, description = ?, image_url = COALESCE(?, image_url), 
           commission_rate = ?, is_active = ?
       WHERE id = ?`,
      [name.trim(), slug, description || '', image_url, commission_rate, is_active, id]
    );
  }

  static async delete(id) {
    // Check if category has products
    const prods = await query('SELECT COUNT(*) as count FROM products WHERE category_id = ?', [id]);
    if (prods[0].count > 0) {
      throw new Error(`Cannot delete category with ${prods[0].count} existing products. Disable it instead.`);
    }
    return await query('DELETE FROM categories WHERE id = ?', [id]);
  }
}

module.exports = CategoryModel;
