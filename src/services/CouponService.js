/**
 * Coupon Service (FR-56, BR-19, UC-22)
 * Enforces BR-19:
 * 1. Only one coupon can be used per order.
 * 2. Coupon must be active, not expired, within usage limit, and above minimum order.
 * 3. A discount can NEVER make the item total negative.
 */

const CouponModel = require('../models/CouponModel');

class CouponService {
  /**
   * Validate a coupon code against a cart and customer
   */
  static async validateCoupon({ code, customerId, subtotal, cartItems = [] }) {
    if (!code || typeof code !== 'string' || !code.trim()) {
      throw new Error('Please enter a valid coupon code.');
    }

    const coupon = await CouponModel.findByCode(code);
    if (!coupon) {
      throw new Error(`Coupon code '${code.trim().toUpperCase()}' is invalid.`);
    }

    if (!coupon.is_active) {
      throw new Error('This coupon is currently inactive.');
    }

    const now = new Date();
    if (new Date(coupon.expiry_date) < now) {
      throw new Error('This coupon has expired.');
    }

    if (coupon.start_date && new Date(coupon.start_date) > now) {
      throw new Error('This coupon promotion has not started yet.');
    }

    // Check total platform usage limit
    if (coupon.usage_limit_total !== null && coupon.used_count >= coupon.usage_limit_total) {
      throw new Error('This coupon has reached its maximum redemption limit.');
    }

    // Check per-user limit
    if (customerId) {
      const userUsage = await CouponModel.getUserUsageCount(coupon.id, customerId);
      if (userUsage >= coupon.usage_limit_per_user) {
        throw new Error(`You have already redeemed this coupon the maximum allowed times (${coupon.usage_limit_per_user}).`);
      }
    }

    // Check minimum order amount
    const orderSubtotal = parseFloat(subtotal);
    const minOrder = parseFloat(coupon.min_order_amount);
    if (orderSubtotal < minOrder) {
      throw new Error(`Minimum order amount of Rs. ${minOrder.toFixed(2)} is required to use this coupon (Current: Rs. ${orderSubtotal.toFixed(2)}).`);
    }

    // Shop restriction check: if shop_id is set, only items from that shop are eligible
    let eligibleAmount = orderSubtotal;
    if (coupon.shop_id) {
      const shopItems = cartItems.filter(item => item.shop_id === coupon.shop_id);
      if (shopItems.length === 0) {
        throw new Error(`This coupon is only valid for purchases from ${coupon.shop_name || 'the issuing shop'}.`);
      }
      eligibleAmount = shopItems.reduce((sum, item) => sum + (parseFloat(item.price) * item.quantity), 0);
    }

    // Calculate discount amount
    let discountAmount = 0;
    if (coupon.discount_type === 'percent') {
      discountAmount = (eligibleAmount * parseFloat(coupon.discount_value)) / 100;
      if (coupon.max_discount_amount) {
        discountAmount = Math.min(discountAmount, parseFloat(coupon.max_discount_amount));
      }
    } else {
      // Fixed amount
      discountAmount = Math.min(parseFloat(coupon.discount_value), eligibleAmount);
    }

    discountAmount = parseFloat(discountAmount.toFixed(2));

    // BR-19: Discount can never make total negative
    if (discountAmount > orderSubtotal) {
      discountAmount = orderSubtotal;
    }

    return {
      valid: true,
      coupon,
      discountAmount,
      newSubtotal: parseFloat((orderSubtotal - discountAmount).toFixed(2))
    };
  }
}

module.exports = CouponService;
