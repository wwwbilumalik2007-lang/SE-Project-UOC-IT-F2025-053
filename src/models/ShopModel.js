/**
 * Shop Model
 * Manages seller shops, storefronts, and onboarding approvals (FR-11, FR-17, BR-5)
 */

const { query } = require('../../config/database');

class ShopModel {
  static async findById(id) {
    const rows = await query('SELECT * FROM shops WHERE id = ?', [id]);
    return rows[0] || null;
  }

  static async findBySellerId(sellerId) {
    const rows = await query('SELECT * FROM shops WHERE seller_id = ?', [sellerId]);
    return rows[0] || null;
  }

  static async findBySlug(slug) {
    const rows = await query('SELECT * FROM shops WHERE slug = ?', [slug]);
    return rows[0] || null;
  }

  static async create({ seller_id, name, slug, description, address, phone, logo_url, banner_url }) {
    const result = await query(
      `INSERT INTO shops (seller_id, name, slug, description, address, phone, logo_url, banner_url, approval_status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending')`,
      [seller_id, name.trim(), slug, description || '', address.trim(), phone.trim(), logo_url || '/images/shop-default.png', banner_url || null]
    );
    return result.insertId;
  }

  static async update(id, { name, description, address, phone, logo_url, banner_url }) {
    return await query(
      `UPDATE shops 
       SET name = ?, description = ?, address = ?, phone = ?, 
           logo_url = COALESCE(?, logo_url), banner_url = COALESCE(?, banner_url)
       WHERE id = ?`,
      [name.trim(), description || '', address.trim(), phone.trim(), logo_url, banner_url, id]
    );
  }

  static async updateApproval(id, status, rejectionReason = null) {
    return await query(
      'UPDATE shops SET approval_status = ?, rejection_reason = ? WHERE id = ?',
      [status, rejectionReason, id]
    );
  }

  static async getApprovedShops() {
    return await query('SELECT * FROM shops WHERE approval_status = \'approved\' ORDER BY avg_rating DESC, name ASC');
  }

  static async getAllShops() {
    return await query(
      `SELECT s.*, u.name as seller_name, u.email as seller_email
       FROM shops s
       JOIN users u ON s.seller_id = u.id
       ORDER BY s.created_at DESC`
    );
  }

  static async recalculateRating(shopId) {
    const [stats] = await query(
      `SELECT AVG(rating) as avg_rating, COUNT(*) as total_reviews
       FROM reviews 
       WHERE shop_id = ? AND is_hidden = 0`,
      [shopId]
    );
    const avg = stats.avg_rating ? parseFloat(stats.avg_rating).toFixed(2) : 0.00;
    const count = stats.total_reviews || 0;
    await query('UPDATE shops SET avg_rating = ?, total_reviews = ? WHERE id = ?', [avg, count, shopId]);
  }
}

module.exports = ShopModel;
