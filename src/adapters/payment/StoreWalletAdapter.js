/**
 * Store Wallet Payment Adapter (FR-49, BR-20)
 * Processes instant debit from customer's internal wallet balance.
 * Enforces non-negative balance guard.
 */

const IPaymentAdapter = require('./IPaymentAdapter');
const { PAYMENT_METHOD, PAYMENT_STATUS } = require('../../../config/constants');
const SettingModel = require('../../models/SettingModel');

class StoreWalletAdapter extends IPaymentAdapter {
  constructor() {
    super(PAYMENT_METHOD.STORE_WALLET);
  }

  async initiatePayment(orderDetails, conn = null) {
    const isEnabled = await SettingModel.get('enable_store_wallet', '1');
    if (isEnabled !== '1') {
      return { success: false, error: 'Store Wallet payment is currently disabled by administration.' };
    }

    const WalletService = require('../../services/WalletService');
    const customerId = orderDetails.customer_id;
    const amount = parseFloat(orderDetails.total_amount);

    const wallet = await WalletService.getWallet(customerId);
    if (!wallet || parseFloat(wallet.balance) < amount) {
      const balance = wallet ? parseFloat(wallet.balance).toFixed(2) : '0.00';
      return {
        success: false,
        error: `Insufficient wallet balance (Current: Rs. ${balance}, Required: Rs. ${amount.toFixed(2)}). Please top up your wallet or select another payment method.`
      };
    }

    // Debit wallet atomically inside transaction
    const debitResult = await WalletService.debit({
      userId: customerId,
      amount,
      referenceId: orderDetails.order_number,
      description: `Payment for Order #${orderDetails.order_number}`,
      conn
    });

    return {
      success: true,
      paymentMethod: PAYMENT_METHOD.STORE_WALLET,
      paymentStatus: PAYMENT_STATUS.PAID,
      paidInstantly: true,
      transactionRef: debitResult.transactionId,
      message: `Paid Rs. ${amount.toFixed(2)} using Store Wallet balance. Remaining balance: Rs. ${debitResult.newBalance.toFixed(2)}.`
    };
  }

  async handleCallback() {
    return { verified: true, status: PAYMENT_STATUS.PAID };
  }

  async processRefund(refundDetails) {
    const WalletService = require('../../services/WalletService');
    await WalletService.credit({
      userId: refundDetails.customerId,
      amount: refundDetails.amount,
      referenceId: `REFUND-${refundDetails.orderId}`,
      description: `Refund for Order #${refundDetails.orderNumber}: ${refundDetails.reason}`
    });

    return {
      success: true,
      refundRef: `WALLET-RF-${Date.now()}`,
      message: `Rs. ${refundDetails.amount.toFixed(2)} credited back to customer Store Wallet.`
    };
  }
}

module.exports = StoreWalletAdapter;
