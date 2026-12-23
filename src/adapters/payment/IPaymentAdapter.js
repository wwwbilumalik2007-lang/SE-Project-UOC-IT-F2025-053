/**
 * Payment Provider Adapter Interface
 * All payment gateways (COD, Card, JazzCash, Easypaisa, Wallet) implement this contract.
 * Facilitates zero-refactor expansion for Phase 2 (FR-43 to FR-50).
 */

class IPaymentAdapter {
  constructor(methodKey) {
    this.methodKey = methodKey;
  }

  /**
   * Initialize a payment for an order
   * @param {Object} orderDetails { orderId, orderNumber, amount, customer, shop }
   * @returns {Promise<{ success: boolean, paymentStatus: string, redirectUrl?: string, transactionRef?: string }>}
   */
  async initiatePayment(orderDetails) {
    throw new Error('initiatePayment() must be implemented by adapter subclass');
  }

  /**
   * Handle and verify gateway webhook/callback
   * @param {Object} payload 
   * @returns {Promise<{ verified: boolean, orderId: number, status: string, signatureValid: boolean }>}
   */
  async handleCallback(payload) {
    throw new Error('handleCallback() must be implemented by adapter subclass');
  }

  /**
   * Process a refund
   * @param {Object} refundDetails { orderId, paymentId, amount, reason }
   * @returns {Promise<{ success: boolean, refundRef: string }>}
   */
  async processRefund(refundDetails) {
    throw new Error('processRefund() must be implemented by adapter subclass');
  }
}

module.exports = IPaymentAdapter;
