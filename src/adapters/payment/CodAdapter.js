/**
 * Cash on Delivery (COD) Payment Adapter (Phase 1 & Phase 2)
 * Handles physical cash collection by the seller upon delivery.
 * Enforces BR-1, BR-21 (COD limit & high-risk checks), BR-29 (Zone/Admin switch).
 */

const IPaymentAdapter = require('./IPaymentAdapter');
const { PAYMENT_METHOD, PAYMENT_STATUS, LIMITS } = require('../../../config/constants');
const SettingModel = require('../../models/SettingModel');
const UserModel = require('../../models/UserModel');

class CodAdapter extends IPaymentAdapter {
  constructor() {
    super(PAYMENT_METHOD.COD);
  }

  /**
   * Initiate COD order payment
   * Validates COD limits and high-risk flags (BR-21, FR-55)
   */
  async initiatePayment(orderDetails) {
    // 1. Check if COD is globally enabled by Admin (FR-43, BR-29)
    const isEnabled = await SettingModel.get('enable_cod', '1');
    if (isEnabled !== '1') {
      return {
        success: false,
        error: 'Cash on Delivery is currently disabled by marketplace administration. Please select an online payment method.'
      };
    }

    // 2. Check COD order limit (BR-21, FR-55)
    const codLimit = await SettingModel.getCodLimit();
    if (parseFloat(orderDetails.total_amount) > codLimit) {
      return {
        success: false,
        requiresOnlinePayment: true,
        error: `Order total of Rs. ${parseFloat(orderDetails.total_amount).toLocaleString()} exceeds the maximum Cash on Delivery limit of Rs. ${codLimit.toLocaleString()}. Online payment is required.`
      };
    }

    // 3. Check Customer High-Risk status (BR-21: 2+ failed COD deliveries)
    if (orderDetails.customer_id) {
      const customer = await UserModel.findById(orderDetails.customer_id);
      if (customer && (customer.is_high_risk || customer.failed_cod_count >= LIMITS.HIGH_RISK_FAILED_COD_THRESHOLD)) {
        return {
          success: false,
          requiresOnlinePayment: true,
          error: 'Your account has been flagged for repeated failed COD deliveries. Please pay using an online method or Store Wallet.'
        };
      }
    }

    return {
      success: true,
      paymentMethod: PAYMENT_METHOD.COD,
      paymentStatus: PAYMENT_STATUS.PENDING,
      message: 'Cash on Delivery selected. Please keep exact cash ready upon delivery.'
    };
  }

  async handleCallback() {
    return { verified: true, status: PAYMENT_STATUS.PAID };
  }

  async processRefund(refundDetails) {
    return {
      success: true,
      refundRef: `COD-REFUND-${Date.now()}`,
      message: 'COD refund recorded. Store wallet credit issued or settled directly.'
    };
  }
}

module.exports = CodAdapter;
