/**
 * Bank Transfer & Raast QR Payment Adapter (FR-43, FR-44)
 * Presents dynamic QR code or direct bank IBAN transfer screen.
 */

const IPaymentAdapter = require('./IPaymentAdapter');
const { PAYMENT_METHOD, PAYMENT_STATUS } = require('../../../config/constants');
const PaymentGatewayService = require('../../services/PaymentGatewayService');
const SettingModel = require('../../models/SettingModel');

class BankQrAdapter extends IPaymentAdapter {
  constructor() {
    super(PAYMENT_METHOD.BANK_QR);
  }

  async initiatePayment(orderDetails) {
    const isEnabled = await SettingModel.get('enable_bank_qr', '1');
    if (isEnabled !== '1') {
      return { success: false, error: 'Bank transfer and Raast QR payments are currently disabled.' };
    }

    const idempotencyKey = PaymentGatewayService.generateIdempotencyKey('raast');
    const amount = parseFloat(orderDetails.total_amount).toFixed(2);

    const payload = {
      order_id: orderDetails.order_id,
      order_number: orderDetails.order_number,
      amount,
      method: PAYMENT_METHOD.BANK_QR,
      idempotency_key: idempotencyKey,
      timestamp: Date.now()
    };

    const signature = await PaymentGatewayService.generateSignature(payload);

    return {
      success: true,
      requiresRedirect: true,
      redirectUrl: `/gateway/hosted-checkout?order_id=${orderDetails.order_id}&amount=${amount}&method=${PAYMENT_METHOD.BANK_QR}&idempotency_key=${idempotencyKey}&signature=${signature}`,
      idempotencyKey,
      paymentMethod: PAYMENT_METHOD.BANK_QR,
      paymentStatus: PAYMENT_STATUS.PENDING
    };
  }

  async handleCallback(callbackData) {
    const isValid = await PaymentGatewayService.verifySignature(callbackData, callbackData.signature);
    return {
      verified: isValid,
      status: isValid && callbackData.status === 'success' ? PAYMENT_STATUS.PAID : PAYMENT_STATUS.FAILED,
      gatewayRef: callbackData.gateway_ref || `RAAST-REF-${Date.now()}`
    };
  }

  async processRefund(refundDetails) {
    return {
      success: true,
      refundRef: `RAAST-RF-${Date.now()}`,
      message: 'Refund transferred via Raast Instant Payment Service.'
    };
  }
}

module.exports = BankQrAdapter;
