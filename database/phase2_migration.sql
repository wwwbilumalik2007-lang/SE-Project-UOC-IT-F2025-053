-- ========================================================
-- Shopping Wopping: Online Marketplace
-- Database Migration: Phase 2 (Payments & Finance)
-- Covers FR-43 to FR-55, NFR-15 to 16, BR-14 to 21, BR-26 to 29
-- ========================================================

USE uoc_marketplace;

-- 1. Extend orders table for online payment states and commission tracking
ALTER TABLE orders 
  MODIFY COLUMN status ENUM(
    'awaiting_payment',
    'placed',
    'confirmed',
    'packed',
    'in_transit',
    'delivered',
    'delivery_failed',
    'cancelled',
    'rejected',
    'payment_expired',
    'return_requested',
    'return_accepted',
    'return_rejected',
    'closed'
  ) NOT NULL DEFAULT 'placed',
  MODIFY COLUMN payment_method ENUM(
    'cod',
    'card',
    'wallet',
    'bank_qr',
    'store_wallet'
  ) NOT NULL DEFAULT 'cod',
  MODIFY COLUMN payment_status ENUM(
    'pending',
    'paid',
    'failed',
    'refunded',
    'partially_refunded'
  ) NOT NULL DEFAULT 'pending',
  ADD COLUMN payment_expires_at DATETIME NULL AFTER paid_at,
  ADD COLUMN commission_rate DECIMAL(5,2) NOT NULL DEFAULT 5.00 AFTER delivery_fee,
  ADD COLUMN commission_amount DECIMAL(10,2) NOT NULL DEFAULT 0.00 AFTER commission_rate;

-- 2. Extend users table for risk flags
ALTER TABLE users
  ADD COLUMN failed_cod_count INT UNSIGNED NOT NULL DEFAULT 0 AFTER failed_attempts,
  ADD COLUMN is_high_risk TINYINT(1) NOT NULL DEFAULT 0 AFTER failed_cod_count;

-- 4. Create Payments Table (FR-44, FR-46, NFR-15, NFR-16)
CREATE TABLE IF NOT EXISTS payments (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    order_id INT UNSIGNED NOT NULL,
    customer_id INT UNSIGNED NOT NULL,
    payment_method ENUM('cod', 'card', 'wallet', 'bank_qr', 'store_wallet') NOT NULL,
    amount DECIMAL(10,2) NOT NULL,
    status ENUM('pending', 'paid', 'failed', 'refunded', 'partially_refunded') NOT NULL DEFAULT 'pending',
    gateway_reference VARCHAR(100) NULL,
    gateway_token VARCHAR(100) NULL,
    idempotency_key VARCHAR(100) NOT NULL UNIQUE,
    failure_reason VARCHAR(255) NULL,
    paid_at DATETIME NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
    FOREIGN KEY (customer_id) REFERENCES users(id) ON DELETE RESTRICT,
    INDEX idx_pay_order (order_id),
    INDEX idx_pay_idempotency (idempotency_key)
) ENGINE=InnoDB;

-- 5. Create Refunds Table (FR-48, BR-16, BR-27)
CREATE TABLE IF NOT EXISTS refunds (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    order_id INT UNSIGNED NOT NULL,
    payment_id INT UNSIGNED NULL,
    customer_id INT UNSIGNED NOT NULL,
    amount DECIMAL(10,2) NOT NULL,
    refund_method ENUM('original_method', 'store_wallet', 'cash') NOT NULL,
    status ENUM('pending', 'approved', 'processed', 'rejected') NOT NULL DEFAULT 'pending',
    reason VARCHAR(255) NOT NULL,
    gateway_refund_ref VARCHAR(100) NULL,
    processed_by_admin_id INT UNSIGNED NULL,
    processed_at DATETIME NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
    FOREIGN KEY (payment_id) REFERENCES payments(id) ON DELETE SET NULL,
    FOREIGN KEY (customer_id) REFERENCES users(id) ON DELETE RESTRICT,
    FOREIGN KEY (processed_by_admin_id) REFERENCES users(id) ON DELETE SET NULL,
    INDEX idx_refund_order (order_id)
) ENGINE=InnoDB;

-- 6. Create Customer Wallets & Transactions (FR-49, BR-20)
CREATE TABLE IF NOT EXISTS wallets (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id INT UNSIGNED NOT NULL UNIQUE,
    balance DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS wallet_transactions (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    wallet_id INT UNSIGNED NOT NULL,
    user_id INT UNSIGNED NOT NULL,
    type ENUM('top_up', 'order_payment', 'order_refund', 'admin_adjustment') NOT NULL,
    amount DECIMAL(10,2) NOT NULL,
    balance_after DECIMAL(10,2) NOT NULL,
    reference_id VARCHAR(100) NULL,
    description VARCHAR(255) NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (wallet_id) REFERENCES wallets(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_wallet_user (user_id, created_at)
) ENGINE=InnoDB;

-- 7. Create Saved Payment Tokens Table (FR-50, BR-15)
CREATE TABLE IF NOT EXISTS saved_payment_methods (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    customer_id INT UNSIGNED NOT NULL,
    method_type ENUM('card', 'mobile_wallet') NOT NULL,
    gateway_token VARCHAR(100) NOT NULL,
    display_label VARCHAR(100) NOT NULL,
    expiry_info VARCHAR(20) NULL,
    is_default TINYINT(1) NOT NULL DEFAULT 0,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (customer_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 9. Create Seller Payouts Table (FR-51, FR-52, BR-17, BR-18, UC-25)
CREATE TABLE IF NOT EXISTS seller_payouts (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    seller_id INT UNSIGNED NOT NULL,
    shop_id INT UNSIGNED NOT NULL,
    period_start DATE NOT NULL,
    period_end DATE NOT NULL,
    gross_sales DECIMAL(10,2) NOT NULL,
    commission_deducted DECIMAL(10,2) NOT NULL,
    refunds_deducted DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    held_cod_cash DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    net_payout_amount DECIMAL(10,2) NOT NULL,
    bank_name VARCHAR(100) NULL,
    account_number VARCHAR(100) NULL,
    bank_transfer_ref VARCHAR(100) NULL,
    status ENUM('draft', 'pending_approval', 'approved', 'paid', 'rejected') NOT NULL DEFAULT 'pending_approval',
    approved_by_admin_id INT UNSIGNED NULL,
    paid_at DATETIME NULL,
    statement_notes VARCHAR(255) NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (seller_id) REFERENCES users(id) ON DELETE RESTRICT,
    FOREIGN KEY (shop_id) REFERENCES shops(id) ON DELETE RESTRICT,
    FOREIGN KEY (approved_by_admin_id) REFERENCES users(id) ON DELETE SET NULL,
    INDEX idx_payout_shop (shop_id, status)
) ENGINE=InnoDB;

-- 10. Update Platform Settings with Phase 2 Configs (FR-43, FR-55, BR-29)
INSERT INTO system_settings (setting_key, setting_value, description) VALUES
('enable_cod', '1', 'Admin master switch for Cash on Delivery (1=Enabled, 0=Disabled)'),
('enable_card', '1', 'Admin master switch for Credit/Debit Cards via hosted page'),
('enable_wallet', '1', 'Admin master switch for Mobile Wallets (JazzCash/Easypaisa)'),
('enable_bank_qr', '1', 'Admin master switch for Bank Transfer & Raast QR'),
('enable_store_wallet', '1', 'Admin master switch for Store Wallet payment option'),
('online_payment_expiry_minutes', '30', 'Auto-cancellation duration for unpaid online orders (BR-14)'),
('seller_payout_return_hold_days', '3', 'Hold duration after delivery before earnings become payable (BR-18)'),
('gateway_secret_key', 'uoc_marketplace_hmac_secret_2026_chakwal', 'Secret key for HMAC-SHA256 gateway signatures')
ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value);
