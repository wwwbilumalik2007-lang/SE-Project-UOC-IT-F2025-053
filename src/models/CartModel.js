/**
 * Cart Model
 * Persistent shopping cart management across sessions (FR-4)
 */

const { query } = require('../../config/database');

class CartModel {
  static async getOrCreateCart(customerId) {
    const carts = await query('SELECT * FROM carts WHERE customer_id = ?', [customerId]);
    if (carts.length) return carts[0];

    const result = await query('INSERT INTO carts (customer_id) VALUES (?)', [customerId]);
    return { id: result.insertId, customer_id: customerId };
  }

  /** Number shown on the cart badge (does not create a cart) */
  static async getCount(customerId) {
    const rows = await query(
      `SELECT COALESCE(SUM(ci.quantity), 0) AS n
       FROM carts c
       JOIN cart_items ci ON ci.cart_id = c.id
       JOIN products p ON p.id = ci.product_id
       WHERE c.customer_id = ? AND p.is_active = 1`,
      [customerId]
    );
    return Number(rows[0].n);
  }

  static async getCartItems(customerId) {
    const cart = await this.getOrCreateCart(customerId);
    const items = await query(
      `SELECT ci.*, p.name as product_name, p.slug as product_slug, p.sku, 
              COALESCE(p.sale_price, p.price) as current_price, p.price as original_price,
              p.stock_qty, p.image_url, p.shop_id, s.name as shop_name, s.approval_status
       FROM cart_items ci
       JOIN products p ON ci.product_id = p.id
       JOIN shops s ON p.shop_id = s.id
       WHERE ci.cart_id = ? AND p.is_active = 1`,
      [cart.id]
    );

    let subtotal = 0;
    let shopId = null;
    let hasOutOfStock = false;

    items.forEach(item => {
      item.item_subtotal = parseFloat(item.current_price) * item.quantity;
      subtotal += item.item_subtotal;
      if (!shopId) shopId = item.shop_id;
      if (item.stock_qty < item.quantity) hasOutOfStock = true;
    });

    return {
      cartId: cart.id,
      items,
      subtotal: parseFloat(subtotal.toFixed(2)),
      shopId,
      hasOutOfStock,
      totalCount: items.reduce((sum, i) => sum + i.quantity, 0)
    };
  }

  static async addItem(customerId, productId, quantity = 1) {
    const cart = await this.getOrCreateCart(customerId);
    
    // Check if product exists in cart
    const existing = await query(
      'SELECT * FROM cart_items WHERE cart_id = ? AND product_id = ?',
      [cart.id, productId]
    );

    if (existing.length) {
      const newQty = existing[0].quantity + quantity;
      await query(
        'UPDATE cart_items SET quantity = ?, updated_at = NOW() WHERE id = ?',
        [newQty, existing[0].id]
      );
      return existing[0].id;
    } else {
      const result = await query(
        'INSERT INTO cart_items (cart_id, product_id, quantity) VALUES (?, ?, ?)',
        [cart.id, productId, quantity]
      );
      return result.insertId;
    }
  }

  static async updateItemQuantity(customerId, itemId, quantity) {
    const cart = await this.getOrCreateCart(customerId);
    if (quantity <= 0) {
      return await this.removeItem(customerId, itemId);
    }
    return await query(
      'UPDATE cart_items SET quantity = ?, updated_at = NOW() WHERE id = ? AND cart_id = ?',
      [quantity, itemId, cart.id]
    );
  }

  static async removeItem(customerId, itemId) {
    const cart = await this.getOrCreateCart(customerId);
    return await query(
      'DELETE FROM cart_items WHERE id = ? AND cart_id = ?',
      [itemId, cart.id]
    );
  }

  static async clearCart(customerId) {
    const cart = await this.getOrCreateCart(customerId);
    return await query('DELETE FROM cart_items WHERE cart_id = ?', [cart.id]);
  }
}

module.exports = CartModel;
