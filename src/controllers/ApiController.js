/**
 * REST API Controller (FR-76)
 * Provides clean JSON endpoints for catalog, cart, and order tracking
 */

const ProductModel = require('../models/ProductModel');
const CategoryModel = require('../models/CategoryModel');
const CartModel = require('../models/CartModel');
const OrderModel = require('../models/OrderModel');
const CouponService = require('../services/CouponService');
const LoyaltyService = require('../services/LoyaltyService');

class ApiController {
  static async getCatalog(req, res) {
    try {
      const products = await ProductModel.searchCatalog(req.query);
      res.json({ success: true, count: products.length, data: products });
    } catch (err) {
      res.status(500).json({ success: false, error: err.message });
    }
  }

  static async getCategories(req, res) {
    try {
      const categories = await CategoryModel.getAll(true);
      res.json({ success: true, data: categories });
    } catch (err) {
      res.status(500).json({ success: false, error: err.message });
    }
  }

  static async getProductDetails(req, res) {
    try {
      const product = await ProductModel.findById(req.params.id);
      if (!product) return res.status(404).json({ success: false, error: 'Product not found' });
      res.json({ success: true, data: product });
    } catch (err) {
      res.status(500).json({ success: false, error: err.message });
    }
  }

  static async getOrderStatus(req, res) {
    try {
      const order = await OrderModel.findByOrderNumber(req.params.orderNumber);
      if (!order) return res.status(404).json({ success: false, error: 'Order not found' });
      res.json({
        success: true,
        data: {
          orderNumber: order.order_number,
          status: order.status,
          paymentStatus: order.payment_status,
          totalAmount: order.total_amount,
          placedAt: order.placed_at,
          deliveredAt: order.delivered_at,
          history: order.history
        }
      });
    } catch (err) {
      res.status(500).json({ success: false, error: err.message });
    }
  }

  static async applyCoupon(req, res) {
    const { code, subtotal } = req.body;
    try {
      const customerId = req.session.user ? req.session.user.id : null;
      let cartItems = [];
      if (customerId) {
        const cartData = await CartModel.getCartItems(customerId);
        cartItems = cartData.items;
      }
      const result = await CouponService.validateCoupon({
        code,
        customerId,
        subtotal: parseFloat(subtotal || 0),
        cartItems
      });
      res.json({ success: true, ...result });
    } catch (err) {
      res.status(400).json({ success: false, error: err.message });
    }
  }

  static async calculateLoyalty(req, res) {
    const { points, subtotal } = req.body;
    try {
      if (!req.session.user) {
        return res.status(401).json({ success: false, error: 'Login required to redeem loyalty points.' });
      }
      const result = await LoyaltyService.calculateRedemption({
        customerId: req.session.user.id,
        requestedPoints: points,
        subtotal: parseFloat(subtotal || 0)
      });
      res.json({ success: true, ...result });
    } catch (err) {
      res.status(400).json({ success: false, error: err.message });
    }
  }

  static async searchSuggestions(req, res) {
    const queryStr = req.query.q || '';
    try {
      const { query } = require('../../config/database');
      
      let rows;
      if (!queryStr || queryStr.trim().length === 0) {
        // Return popular/featured items when input is focused or empty
        rows = await query(
          `SELECT p.id, p.name, p.slug, p.price, p.sale_price, p.image_url, c.name as category_name, s.name as shop_name
           FROM products p
           JOIN categories c ON p.category_id = c.id
           JOIN shops s ON p.shop_id = s.id
           WHERE p.is_active = 1
             AND p.image_url IS NOT NULL AND p.image_url != '' AND p.image_url NOT LIKE '%default%'
           ORDER BY p.id ASC LIMIT 6`
        );
      } else {
        const kw = `%${queryStr.trim()}%`;
        const prefix = `${queryStr.trim()}%`;
        rows = await query(
          `SELECT p.id, p.name, p.slug, p.price, p.sale_price, p.image_url, c.name as category_name, s.name as shop_name
           FROM products p
           JOIN categories c ON p.category_id = c.id
           JOIN shops s ON p.shop_id = s.id
           WHERE (p.name LIKE ? OR p.description LIKE ? OR c.name LIKE ? OR s.name LIKE ?) 
             AND p.is_active = 1
             AND p.image_url IS NOT NULL AND p.image_url != '' AND p.image_url NOT LIKE '%default%'
           ORDER BY (p.name LIKE ?) DESC, p.id ASC LIMIT 6`,
          [kw, kw, kw, kw, prefix]
        );
      }

      // Also get matching categories for quick filter suggestion
      let matchedCategories = [];
      if (queryStr.trim().length >= 2) {
        matchedCategories = await query(
          `SELECT id, name, slug FROM categories WHERE name LIKE ? LIMIT 3`,
          [`%${queryStr.trim()}%`]
        );
      }

      res.json({
        success: true,
        suggestions: rows,
        categories: matchedCategories
      });
    } catch (err) {
      console.error('searchSuggestions error:', err);
      res.status(500).json({ success: false, error: err.message });
    }
  }
}

module.exports = ApiController;
