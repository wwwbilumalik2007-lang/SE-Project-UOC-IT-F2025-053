/**
 * Commission Service (FR-51, BR-17)
 * Enforces BR-17: Platform commission applies ONLY to merchandise items subtotal.
 * Delivery charges and taxes are completely excluded from commission calculation.
 */

const SettingModel = require('../models/SettingModel');

class CommissionService {
  /**
   * Calculate commission for an order
   * @param {Object} params
   * @param {number} params.itemTotal - Subtotal of merchandise items
   * @param {number|null} params.customRate - Optional override rate percentage
   */
  static async calculateCommission({ itemTotal, customRate = null }) {
    const subtotal = parseFloat(itemTotal);
    if (isNaN(subtotal) || subtotal < 0) {
      throw new Error('Valid item total is required for commission calculation.');
    }

    let rate = customRate;
    if (rate === null || rate === undefined) {
      try {
        const rateSetting = await SettingModel.get('platform_commission_rate', '5.00');
        rate = parseFloat(rateSetting);
      } catch (e) {
        rate = 5.00;
      }
    }

    rate = parseFloat(rate);
    if (isNaN(rate) || rate < 0 || rate > 100) {
      rate = 5.00;
    }

    // BR-17: Calculate solely on item subtotal
    const commissionAmount = parseFloat(((subtotal * rate) / 100).toFixed(2));
    const sellerEarnings = parseFloat((subtotal - commissionAmount).toFixed(2));

    return {
      rate,
      commissionAmount,
      sellerEarnings
    };
  }
}

module.exports = CommissionService;
