/**
 * Payment Gateway Security & Signature Service
 * Implements HMAC-SHA256 signature generation and verification for hosted checkout & webhooks.
 * Enforces PCI DSS zero-card-storage boundaries (NFR-15, NFR-16).
 */

const crypto = require('crypto');
const SettingModel = require('../models/SettingModel');

class PaymentGatewayService {
  static async getSecretKey() {
    const secret = await SettingModel.get('gateway_secret_key', 'uoc_marketplace_hmac_secret_2026_chakwal');
    return secret;
  }

  /**
   * Generates HMAC-SHA256 signature for payload
   */
  static async generateSignature(data) {
    const secret = await this.getSecretKey();
    const sortedKeys = Object.keys(data).sort();
    const serialized = sortedKeys
      .filter(k => k !== 'signature' && data[k] !== undefined && data[k] !== null)
      .map(k => `${k}=${data[k]}`)
      .join('&');

    return crypto.createHmac('sha256', secret).update(serialized).digest('hex');
  }

  /**
   * Verifies signed webhook / callback payload (FR-46, NFR-15)
   */
  static async verifySignature(data, signature) {
    if (!signature) return false;
    const computed = await this.generateSignature(data);
    return crypto.timingSafeEqual(Buffer.from(computed, 'utf8'), Buffer.from(signature, 'utf8'));
  }

  /**
   * Generates a cryptographic idempotency key (NFR-16)
   */
  static generateIdempotencyKey(prefix = 'idemp') {
    return `${prefix}_${Date.now()}_${crypto.randomBytes(8).toString('hex')}`;
  }
}

module.exports = PaymentGatewayService;
