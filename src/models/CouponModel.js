/**
 * Coupon & Promo Code Model (FR-56, BR-19, UC-22)
 * Manages promotional vouchers, discount types, and user usage records.
 */

const { query } = require('../../config/database');

class CouponModel {
  static async findByCode(code) {
    const rows = await query(
      `SELECT c.*, s.name as shop_name 
       FROM coupons c 
       LEFT JOIN shops s ON c.shop_id = s.id 
       WHERE UPPER(c.code) = UPPER(?)`,
      [code.trim()]
    );
    return rows[0] || null;
  }

  static async findById(id) {
    const rows = await query('SELECT * FROM coupons WHERE id = ?', [id]);
    return rows[0] || null;
  }

  static async getUserUsageCount(couponId, userId) {
    const rows = await query(
      'SELECT COUNT(*) as count FROM coupon_usages WHERE coupon_id = ? AND user_id = ?',
      [couponId, userId]
    );
    return parseInt(rows[0] ? rows[0].count : 0, 10);
  }

  static async recordUsage(couponId, userId, orderId, discountApplied, conn = null) {
    const executor = conn || { query };
    await executor.query(
      `INSERT INTO coupon_usages (coupon_id, user_id, order_id, discount_applied) 
       VALUES (?, ?, ?, ?)`,
      [couponId, userId, orderId, discountApplied]
    );
    await executor.query(
      'UPDATE coupons SET used_count = used_count + 1 WHERE id = ?',
      [couponId]
    );
  }

  static async getAll(shopId = null) {
    if (shopId) {
      return await query(
        `SELECT c.*, s.name as shop_name 
         FROM coupons c 
         LEFT JOIN shops s ON c.shop_id = s.id 
         WHERE c.shop_id = ? OR c.shop_id IS NULL 
         ORDER BY c.created_at DESC`,
        [shopId]
      );
    }
    return await query(
      `SELECT c.*, s.name as shop_name 
       FROM coupons c 
       LEFT JOIN shops s ON c.shop_id = s.id 
       ORDER BY c.created_at DESC`
    );
  }

  static async create(data) {
    const sql = `
      INSERT INTO coupons (
        code, shop_id, discount_type, discount_value, min_order_amount,
        max_discount_amount, usage_limit_total, usage_limit_per_user, expiry_date, is_active
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;
    const params = [
      data.code.trim().toUpperCase(),
      data.shop_id || null,
      data.discount_type || 'percent',
      data.discount_value,
      data.min_order_amount || 0.00,
      data.max_discount_amount || null,
      data.usage_limit_total || null,
      data.usage_limit_per_user || 1,
      data.expiry_date,
      data.is_active !== undefined ? data.is_active : 1
    ];
    const result = await query(sql, params);
    return result.insertId;
  }

  static async toggleActive(id) {
    return await query('UPDATE coupons SET is_active = NOT is_active WHERE id = ?', [id]);
  }

  static async delete(id) {
    return await query('DELETE FROM coupons WHERE id = ?', [id]);
  }
}

module.exports = CouponModel;
