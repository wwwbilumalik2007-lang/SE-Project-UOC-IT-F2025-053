/**
 * Mobile Wallet Hosted Payment Adapter (JazzCash / Easypaisa) (FR-43, FR-44, FR-45)
 * Dispatches payment request to simulated mobile wallet portal with MPIN/OTP verification.
 */

const IPaymentAdapter = require('./IPaymentAdapter');
const { PAYMENT_METHOD, PAYMENT_STATUS } = require('../../../config/constants');
const PaymentGatewayService = require('../../services/PaymentGatewayService');
const SettingModel = require('../../models/SettingModel');

class MobileWalletAdapter extends IPaymentAdapter {
  constructor() {
    super(PAYMENT_METHOD.WALLET);
  }

  async initiatePayment(orderDetails) {
    const isEnabled = await SettingModel.get('enable_wallet', '1');
    if (isEnabled !== '1') {
      return { success: false, error: 'Mobile wallet payments (JazzCash/Easypaisa) are currently disabled.' };
    }

    const idempotencyKey = PaymentGatewayService.generateIdempotencyKey('mwallet');
    const amount = parseFloat(orderDetails.total_amount).toFixed(2);

    const payload = {
      order_id: orderDetails.order_id,
      order_number: orderDetails.order_number,
      amount,
      method: PAYMENT_METHOD.WALLET,
      idempotency_key: idempotencyKey,
      timestamp: Date.now()
    };

    const signature = await PaymentGatewayService.generateSignature(payload);

    return {
      success: true,
      requiresRedirect: true,
      redirectUrl: `/gateway/hosted-checkout?order_id=${orderDetails.order_id}&amount=${amount}&method=${PAYMENT_METHOD.WALLET}&idempotency_key=${idempotencyKey}&signature=${signature}`,
      idempotencyKey,
      paymentMethod: PAYMENT_METHOD.WALLET,
      paymentStatus: PAYMENT_STATUS.PENDING
    };
  }

  async handleCallback(callbackData) {
    const isValid = await PaymentGatewayService.verifySignature(callbackData, callbackData.signature);
    return {
      verified: isValid,
      status: isValid && callbackData.status === 'success' ? PAYMENT_STATUS.PAID : PAYMENT_STATUS.FAILED,
      gatewayRef: callbackData.gateway_ref || `MWALLET-REF-${Date.now()}`
    };
  }

  async processRefund(refundDetails) {
    return {
      success: true,
      refundRef: `MWALLET-RF-${Date.now()}`,
      message: 'Refund sent to customer mobile wallet account.'
    };
  }
}

module.exports = MobileWalletAdapter;
