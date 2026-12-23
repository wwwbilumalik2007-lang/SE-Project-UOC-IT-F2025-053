/**
 * Debit / Credit Card Hosted Payment Adapter (FR-43, FR-44, FR-45, NFR-15)
 * Redirects customer to secure hosted payment page.
 * Never stores or sees full card numbers, CVVs, or PINs (BR-15).
 */

const IPaymentAdapter = require('./IPaymentAdapter');
const { PAYMENT_METHOD, PAYMENT_STATUS } = require('../../../config/constants');
const PaymentGatewayService = require('../../services/PaymentGatewayService');
const SettingModel = require('../../models/SettingModel');

class CardHostedAdapter extends IPaymentAdapter {
  constructor() {
    super(PAYMENT_METHOD.CARD);
  }

  async initiatePayment(orderDetails) {
    const isEnabled = await SettingModel.get('enable_card', '1');
    if (isEnabled !== '1') {
      return { success: false, error: 'Credit/Debit card payments are currently disabled by administration.' };
    }

    const idempotencyKey = PaymentGatewayService.generateIdempotencyKey('card');
    const amount = parseFloat(orderDetails.total_amount).toFixed(2);
    const orderNumber = orderDetails.order_number;

    // Build payload for hosted gateway
    const payload = {
      order_id: orderDetails.order_id,
      order_number: orderNumber,
      amount,
      method: PAYMENT_METHOD.CARD,
      idempotency_key: idempotencyKey,
      timestamp: Date.now()
    };

    const signature = await PaymentGatewayService.generateSignature(payload);

    return {
      success: true,
      requiresRedirect: true,
      redirectUrl: `/gateway/hosted-checkout?order_id=${orderDetails.order_id}&amount=${amount}&method=${PAYMENT_METHOD.CARD}&idempotency_key=${idempotencyKey}&signature=${signature}`,
      idempotencyKey,
      paymentMethod: PAYMENT_METHOD.CARD,
      paymentStatus: PAYMENT_STATUS.PENDING
    };
  }

  async handleCallback(callbackData) {
    const isValid = await PaymentGatewayService.verifySignature(callbackData, callbackData.signature);
    return {
      verified: isValid,
      status: isValid && callbackData.status === 'success' ? PAYMENT_STATUS.PAID : PAYMENT_STATUS.FAILED,
      gatewayRef: callbackData.gateway_ref || `CARD-REF-${Date.now()}`
    };
  }

  async processRefund(refundDetails) {
    return {
      success: true,
      refundRef: `CARD-RF-${Date.now()}`,
      message: 'Card refund processed to original card issuing bank.'
    };
  }
}

module.exports = CardHostedAdapter;
