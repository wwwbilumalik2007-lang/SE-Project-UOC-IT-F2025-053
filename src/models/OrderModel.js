/**
 * Order Model
 * Core order operations, status tracking, item retrieval (FR-5, FR-6, FR-7, FR-14, FR-15)
 */

const { query } = require('../../config/database');

class OrderModel {
  static async findById(id) {
    const rows = await query(
      `SELECT o.*, s.name as shop_name, s.address as shop_address, s.phone as shop_phone,
              c.name as customer_name, c.email as customer_email, c.phone as customer_phone,
              (SELECT z.estimated_delivery_time FROM delivery_zones z WHERE z.id = o.zone_id) AS zone_eta,
              (SELECT z.name FROM delivery_zones z WHERE z.id = o.zone_id) AS zone_name
       FROM orders o
       LEFT JOIN shops s ON o.shop_id = s.id
       JOIN users c ON o.customer_id = c.id
       WHERE o.id = ?`,
      [id]
    );
    if (!rows.length) return null;

    const order = rows[0];
    order.items = await this.getOrderItems(order.id);
    order.history = await this.getOrderHistory(order.id);
    order.sub_orders = await query(
      `SELECT o.*, s.name as shop_name 
       FROM orders o 
       JOIN shops s ON o.shop_id = s.id 
       WHERE o.parent_order_id = ?`,
      [order.id]
    );
    return order;
  }

  static async findByOrderNumber(orderNumber) {
    const rows = await query('SELECT id FROM orders WHERE order_number = ?', [orderNumber]);
    if (!rows.length) return null;
    return await this.findById(rows[0].id);
  }

  static async getOrderItems(orderId) {
    return await query(
      `SELECT oi.*, p.slug as product_slug, p.image_url
       FROM order_items oi
       JOIN products p ON oi.product_id = p.id
       WHERE oi.order_id = ?`,
      [orderId]
    );
  }

  static async getOrderHistory(orderId) {
    return await query(
      `SELECT osh.*, u.name as changed_by_name, u.role as changed_by_role
       FROM order_status_history osh
       JOIN users u ON osh.changed_by_user_id = u.id
       WHERE osh.order_id = ?
       ORDER BY osh.created_at ASC`,
      [orderId]
    );
  }

  static async getCustomerOrders(customerId) {
    const orders = await query(
      `SELECT o.*, COALESCE(s.name, 'Multi-Shop Order') as shop_name, COUNT(oi.id) as item_count,
              (SELECT COUNT(*) FROM orders sub WHERE sub.parent_order_id = o.id) as sub_order_count
       FROM orders o
       LEFT JOIN shops s ON o.shop_id = s.id
       LEFT JOIN order_items oi ON o.id = oi.order_id
       WHERE o.customer_id = ? AND o.parent_order_id IS NULL
       GROUP BY o.id
       ORDER BY o.placed_at DESC`,
      [customerId]
    );
    return orders;
  }

  static async getSellerOrders(shopId, statusFilter = null) {
    let sql = `
      SELECT o.*, c.name as customer_name, c.phone as customer_phone, COUNT(oi.id) as item_count,
             (SELECT z.estimated_delivery_time FROM delivery_zones z WHERE z.id = o.zone_id) AS zone_eta
      FROM orders o
      JOIN users c ON o.customer_id = c.id
      LEFT JOIN order_items oi ON o.id = oi.order_id
      WHERE o.shop_id = ?
    `;
    const params = [shopId];

    if (statusFilter) {
      sql += ' AND o.status = ?';
      params.push(statusFilter);
    }

    sql += ' GROUP BY o.id ORDER BY o.placed_at DESC';
    return await query(sql, params);
  }

  static async getAllOrders(filter = {}) {
    let sql = `
      SELECT o.*, COALESCE(s.name, 'Multi-Shop Order') as shop_name, c.name as customer_name
      FROM orders o
      LEFT JOIN shops s ON o.shop_id = s.id
      JOIN users c ON o.customer_id = c.id
      WHERE 1=1
    `;
    const params = [];

    if (filter.status) {
      sql += ' AND o.status = ?';
      params.push(filter.status);
    }
    if (filter.payment_status) {
      sql += ' AND o.payment_status = ?';
      params.push(filter.payment_status);
    }

    sql += ' ORDER BY o.placed_at DESC';
    return await query(sql, params);
  }

  static async logStatusHistory(conn, orderId, oldStatus, newStatus, notes, changedByUserId) {
    const executor = conn || { query };
    await executor.query(
      `INSERT INTO order_status_history (order_id, old_status, new_status, notes, changed_by_user_id)
       VALUES (?, ?, ?, ?, ?)`,
      [orderId, oldStatus, newStatus, notes, changedByUserId]
    );
  }
}

module.exports = OrderModel;
