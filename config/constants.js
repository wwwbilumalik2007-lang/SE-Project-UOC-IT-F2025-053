/**
 * System Constants & Enums for Shopping Wopping Online Marketplace
 * Conforming to SRS v2.0 (November 2026) - Phases 1 & 2
 */

module.exports = {
  ROLES: {
    CUSTOMER: 'customer',
    SELLER: 'seller',
    ADMIN: 'admin'
  },

  USER_STATUS: {
    ACTIVE: 'active',
    BLOCKED: 'blocked',
    PENDING: 'pending'
  },

  SHOP_STATUS: {
    PENDING: 'pending',
    APPROVED: 'approved',
    REJECTED: 'rejected'
  },

  ORDER_STATUS: {
    AWAITING_PAYMENT: 'awaiting_payment', // Phase 2 (FR-47, BR-14)
    PLACED: 'placed',
    CONFIRMED: 'confirmed',
    PACKED: 'packed',
    IN_TRANSIT: 'in_transit',
    DELIVERED: 'delivered',
    DELIVERY_FAILED: 'delivery_failed',
    CANCELLED: 'cancelled',
    REJECTED: 'rejected',
    PAYMENT_EXPIRED: 'payment_expired', // Phase 2 (FR-47, BR-14)
    RETURN_REQUESTED: 'return_requested',
    RETURN_ACCEPTED: 'return_accepted',
    RETURN_REJECTED: 'return_rejected',
    CLOSED: 'closed'
  },

  PAYMENT_METHOD: {
    COD: 'cod',
    CARD: 'card',
    WALLET: 'wallet', // JazzCash / Easypaisa
    BANK_QR: 'bank_qr', // Raast QR / Bank transfer
    STORE_WALLET: 'store_wallet' // Phase 2 (FR-49, BR-20)
  },

  PAYMENT_STATUS: {
    PENDING: 'pending',
    PAID: 'paid',
    FAILED: 'failed',
    REFUNDED: 'refunded',
    PARTIALLY_REFUNDED: 'partially_refunded'
  },

  RETURN_STATUS: {
    PENDING: 'pending',
    APPROVED: 'approved',
    REJECTED: 'rejected'
  },

  REFUND_STATUS: {
    PENDING: 'pending',
    APPROVED: 'approved',
    PROCESSED: 'processed',
    REJECTED: 'rejected'
  },

  PAYOUT_STATUS: {
    DRAFT: 'draft',
    PENDING_APPROVAL: 'pending_approval',
    APPROVED: 'approved',
    PAID: 'paid',
    REJECTED: 'rejected'
  },

  LIMITS: {
    MAX_FAILED_LOGIN_ATTEMPTS: 5,
    LOCKOUT_DURATION_MINUTES: 15,
    SESSION_IDLE_TIMEOUT_MINUTES: 30,
    DEFAULT_BASE_DELIVERY_FEE: 150.00,
    DEFAULT_COD_LIMIT: 25000.00,
    RETURN_WINDOW_DAYS: 3,
    DEFAULT_ONLINE_EXPIRY_MINUTES: 30, // FR-47, BR-14
    DEFAULT_PAYOUT_HOLD_DAYS: 3, // BR-18
    HIGH_RISK_FAILED_COD_THRESHOLD: 2 // BR-21
  },

  // Card brands shown in the footer "We accept" row. Edit this list to add or remove brands.
  ACCEPTED_CARDS: [
    { key: 'visa',       label: 'Visa' },
    { key: 'mastercard', label: 'Mastercard' },
    { key: 'paypak',     label: 'PayPak' },
    { key: 'unionpay',   label: 'UnionPay' },
    { key: 'amex',       label: 'American Express' },
    { key: 'jcb',        label: 'JCB' }
  ]
};
