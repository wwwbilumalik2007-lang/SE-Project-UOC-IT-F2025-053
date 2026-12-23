/**
 * Review Model
 * Verified customer reviews, per-product ratings, helpful votes, photos and seller replies
 * (FR-9, FR-33, FR-34, FR-61, BR-4, BR-24)
 */

const { query } = require('../../config/database');

let schemaReady = null;

/** Creates the extra review columns/tables on first use, so no manual migration is required. */
function ensureSchema() {
  if (schemaReady) return schemaReady;
  schemaReady = (async () => {
    try {
      const cols = await query(
        `SELECT COLUMN_NAME FROM information_schema.COLUMNS
         WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'reviews'`
      );
      const have = new Set(cols.map(c => c.COLUMN_NAME));
      if (!have.has('review_photo_url')) await query('ALTER TABLE reviews ADD COLUMN review_photo_url VARCHAR(255) NULL');
      if (!have.has('is_reported')) await query('ALTER TABLE reviews ADD COLUMN is_reported TINYINT(1) NOT NULL DEFAULT 0');
      if (!have.has('review_photos')) await query('ALTER TABLE reviews ADD COLUMN review_photos TEXT NULL');
      // reviews are allowed on every product, so order_id may be empty for non-buyers
      try { await query('ALTER TABLE reviews MODIFY order_id INT UNSIGNED NULL'); } catch (e) { console.error('order_id relax:', e.message); }
      await query(
        `CREATE TABLE IF NOT EXISTS review_helpful (
           review_id INT UNSIGNED NOT NULL,
           user_id INT UNSIGNED NOT NULL,
           created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
           PRIMARY KEY (review_id, user_id),
           FOREIGN KEY (review_id) REFERENCES reviews(id) ON DELETE CASCADE,
           FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
         ) ENGINE=InnoDB`
      );
    } catch (err) {
      schemaReady = null; // try again next time
      console.error('Review schema check failed:', err.message);
    }
  })();
  return schemaReady;
}

function parsePhotos(row) {
  let list = [];
  if (row.review_photos) {
    try { list = JSON.parse(row.review_photos); } catch (e) { list = []; }
  }
  if (!Array.isArray(list)) list = [];
  if (row.review_photo_url && !list.includes(row.review_photo_url)) list.unshift(row.review_photo_url);
  return list.filter(Boolean).slice(0, 3);
}

/** "Ayesha Khan" -> "Ayesha K." (keeps customers' full names private) */
function publicName(name) {
  const parts = String(name || 'Customer').trim().split(/\s+/);
  if (parts.length < 2) return parts[0];
  return `${parts[0]} ${parts[parts.length - 1].charAt(0)}.`;
}

class ReviewModel {
  static ensureSchema() { return ensureSchema(); }

  /**
   * Reviews of one product.
   * opts: { sort: relevance|newest|highest|lowest, star: 1-5, photosOnly: bool, userId }
   */
  static async getProductReviews(productId, opts = {}) {
    await ensureSchema();
    const { sort = 'relevance', star = null, photosOnly = false, userId = null } = opts;

    let sql = `
      SELECT r.*, c.name AS customer_name,
             (SELECT COUNT(*) FROM review_helpful h WHERE h.review_id = r.id) AS helpful_count,
             (SELECT COUNT(*) FROM review_helpful h2 WHERE h2.review_id = r.id AND h2.user_id = ?) AS voted
      FROM reviews r
      JOIN users c ON r.customer_id = c.id
      WHERE r.product_id = ? AND r.is_hidden = 0`;
    const params = [userId || 0, productId];

    const s = parseInt(star, 10);
    if (s >= 1 && s <= 5) { sql += ' AND r.rating = ?'; params.push(s); }
    if (photosOnly) sql += " AND ((r.review_photos IS NOT NULL AND r.review_photos <> '' AND r.review_photos <> '[]') OR (r.review_photo_url IS NOT NULL AND r.review_photo_url <> ''))";

    switch (sort) {
      case 'newest':  sql += ' ORDER BY r.created_at DESC'; break;
      case 'highest': sql += ' ORDER BY r.rating DESC, r.created_at DESC'; break;
      case 'lowest':  sql += ' ORDER BY r.rating ASC, r.created_at DESC'; break;
      default:        sql += ' ORDER BY helpful_count DESC, CHAR_LENGTH(r.comment) DESC, r.created_at DESC';
    }

    const rows = await query(sql, params);
    return rows.map(r => ({
      ...r,
      customer_name: publicName(r.customer_name),
      photos: parsePhotos(r),
      voted: Number(r.voted) > 0,
      helpful_count: Number(r.helpful_count) || 0
    }));
  }

  /** Average, total and 1-5 star distribution for one product. */
  static async getRatingSummary(productId) {
    const rows = await query(
      `SELECT rating, COUNT(*) AS n FROM reviews
       WHERE product_id = ? AND is_hidden = 0 GROUP BY rating`,
      [productId]
    );
    const counts = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    let total = 0, sum = 0;
    rows.forEach(r => { counts[r.rating] = Number(r.n); total += Number(r.n); sum += r.rating * Number(r.n); });
    return { total, average: total ? Math.round((sum / total) * 10) / 10 : 0, counts };
  }

  /**
   * Every logged-in customer can review every product (one review each).
   * Buyers with a delivered order get the "Verified purchase" badge.
   * Returns { state, order_id, shop_id, verified } where state is:
   *   guest | not_customer | can_review | already_reviewed
   */
  static async getReviewState(customerId, productId, role = 'customer') {
    if (!customerId) return { state: 'guest' };
    if (role && role !== 'customer') return { state: 'not_customer' };

    const done = await query('SELECT id FROM reviews WHERE customer_id = ? AND product_id = ? LIMIT 1', [customerId, productId]);
    if (done.length) return { state: 'already_reviewed' };

    const bought = await query(
      `SELECT o.id AS order_id, o.shop_id
       FROM orders o JOIN order_items oi ON o.id = oi.order_id
       WHERE o.customer_id = ? AND oi.product_id = ? AND o.status = 'delivered'
       ORDER BY o.delivered_at DESC LIMIT 1`,
      [customerId, productId]
    );
    const prod = await query('SELECT shop_id FROM products WHERE id = ?', [productId]);
    const shop_id = bought.length ? bought[0].shop_id : (prod[0] ? prod[0].shop_id : null);
    return { state: 'can_review', order_id: bought.length ? bought[0].order_id : null, shop_id, verified: bought.length > 0 };
  }

  /** Kept for older callers. */
  static async canCustomerReview(customerId, productId) {
    const s = await ReviewModel.getReviewState(customerId, productId);
    return s.state === 'can_review' ? { order_id: s.order_id, shop_id: s.shop_id } : null;
  }

  static async getShopReviews(shopId) {
    await ensureSchema();
    return await query(
      `SELECT r.*, c.name as customer_name, p.name as product_name
       FROM reviews r
       JOIN users c ON r.customer_id = c.id
       JOIN products p ON r.product_id = p.id
       WHERE r.shop_id = ? AND r.is_hidden = 0
       ORDER BY r.created_at DESC`,
      [shopId]
    );
  }

  static async hasReviewed(orderId, productId) {
    const rows = await query('SELECT id FROM reviews WHERE order_id = ? AND product_id = ?', [orderId, productId]);
    return rows.length > 0;
  }

  /** True when the order really contains this product. */
  static async orderHasProduct(orderId, productId) {
    const rows = await query('SELECT 1 FROM order_items WHERE order_id = ? AND product_id = ? LIMIT 1', [orderId, productId]);
    return rows.length > 0;
  }

  static async create({ order_id = null, product_id, shop_id, customer_id, rating, comment, photos = [], verified = false }) {
    await ensureSchema();
    const list = (photos || []).slice(0, 3);
    const result = await query(
      `INSERT INTO reviews (order_id, product_id, shop_id, customer_id, rating, comment,
                            review_photo_url, review_photos, is_verified_purchase)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [order_id || null, product_id, shop_id, customer_id, rating, String(comment).trim(),
       list[0] || null, list.length ? JSON.stringify(list) : null, verified ? 1 : 0]
    );
    return result.insertId;
  }

  /** Toggle a "helpful" vote. Returns { voted, count }. */
  static async toggleHelpful(reviewId, userId) {
    await ensureSchema();
    const existing = await query('SELECT 1 FROM review_helpful WHERE review_id = ? AND user_id = ?', [reviewId, userId]);
    if (existing.length) {
      await query('DELETE FROM review_helpful WHERE review_id = ? AND user_id = ?', [reviewId, userId]);
    } else {
      await query('INSERT INTO review_helpful (review_id, user_id) VALUES (?, ?)', [reviewId, userId]);
    }
    const [{ n }] = await query('SELECT COUNT(*) AS n FROM review_helpful WHERE review_id = ?', [reviewId]);
    return { voted: !existing.length, count: Number(n) };
  }

  static async reportReview(reviewId) {
    return await query('UPDATE reviews SET is_reported = 1 WHERE id = ?', [reviewId]);
  }

  static async addSellerReply(reviewId, shopId, replyText) {
    return await query(
      `UPDATE reviews SET seller_reply = ?, seller_replied_at = NOW() WHERE id = ? AND shop_id = ?`,
      [replyText.trim(), reviewId, shopId]
    );
  }

  static async toggleHidden(reviewId, isHidden) {
    return await query('UPDATE reviews SET is_hidden = ? WHERE id = ?', [isHidden ? 1 : 0, reviewId]);
  }
}

module.exports = ReviewModel;
