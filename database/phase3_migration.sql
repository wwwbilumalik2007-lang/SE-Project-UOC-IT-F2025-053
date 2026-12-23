-- ========================================================
-- Shopping Wopping: Online Marketplace
-- Phase 3 Database Migration (Growth and Experience)
-- Compatible with MySQL 8.0+ and MariaDB 10.4+
-- ========================================================

USE uoc_marketplace;

-- 1. Delivery Zones (FR-66, BR-12)
CREATE TABLE IF NOT EXISTS delivery_zones (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    city VARCHAR(100) NOT NULL DEFAULT 'Chakwal',
    delivery_fee DECIMAL(10,2) NOT NULL DEFAULT 150.00,
    free_delivery_minimum DECIMAL(10,2) NULL,
    estimated_delivery_time VARCHAR(50) NOT NULL DEFAULT '45-90 mins',
    is_active TINYINT(1) NOT NULL DEFAULT 1,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

INSERT IGNORE INTO delivery_zones (id, name, city, delivery_fee, free_delivery_minimum, estimated_delivery_time, is_active) VALUES
(1, 'Chakwal City Centre', 'Chakwal', 150.00, 2000.00, '30-45 mins', 1),
(2, 'Dhudial / UOC Campus', 'Chakwal', 200.00, 2500.00, '45-60 mins', 1),
(3, 'Choa Saidan Shah', 'Chakwal', 300.00, 4000.00, '60-90 mins', 1),
(4, 'Kallar Kahar', 'Chakwal', 350.00, 5000.00, '60-90 mins', 1),
(5, 'Islamabad & Rawalpindi (Twin Cities)', 'Islamabad / Rawalpindi', 200.00, 3000.00, '1-2 Days', 1),
(6, 'Lahore & Central Punjab', 'Lahore', 220.00, 3500.00, '2-3 Days', 1),
(7, 'Faisalabad & Sialkot / Gujranwala', 'Faisalabad / Gujranwala', 220.00, 3500.00, '2-3 Days', 1),
(8, 'Karachi & Sindh Major Hubs', 'Karachi / Sindh', 250.00, 4000.00, '3-4 Days', 1),
(9, 'Peshawar & KPK Region', 'Peshawar / KPK', 250.00, 4000.00, '2-4 Days', 1),
(10, 'Quetta & Balochistan', 'Quetta / Balochistan', 280.00, 5000.00, '3-5 Days', 1),
(11, 'All Other Cities across Pakistan (Nationwide Delivery)', 'Pakistan Nationwide', 250.00, 4000.00, '2-4 Days', 1);

-- 2. Coupons & Promo Codes (FR-56, BR-19)
CREATE TABLE IF NOT EXISTS coupons (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    code VARCHAR(50) NOT NULL UNIQUE,
    shop_id INT UNSIGNED NULL, -- NULL = platform-wide admin coupon
    discount_type ENUM('percent', 'fixed') NOT NULL DEFAULT 'percent',
    discount_value DECIMAL(10,2) NOT NULL,
    min_order_amount DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    max_discount_amount DECIMAL(10,2) NULL,
    usage_limit_total INT UNSIGNED NULL,
    usage_limit_per_user INT UNSIGNED NOT NULL DEFAULT 1,
    used_count INT UNSIGNED NOT NULL DEFAULT 0,
    start_date DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    expiry_date DATETIME NOT NULL,
    is_active TINYINT(1) NOT NULL DEFAULT 1,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (shop_id) REFERENCES shops(id) ON DELETE CASCADE,
    INDEX idx_coupon_code (code, is_active)
) ENGINE=InnoDB;

-- 3. Coupon Usages
CREATE TABLE IF NOT EXISTS coupon_usages (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    coupon_id INT UNSIGNED NOT NULL,
    user_id INT UNSIGNED NOT NULL,
    order_id INT UNSIGNED NOT NULL,
    discount_applied DECIMAL(10,2) NOT NULL,
    used_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (coupon_id) REFERENCES coupons(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
    INDEX idx_coupon_user (coupon_id, user_id)
) ENGINE=InnoDB;

-- 4. Wishlists (FR-57)
CREATE TABLE IF NOT EXISTS wishlists (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    customer_id INT UNSIGNED NOT NULL,
    product_id INT UNSIGNED NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uk_wishlist (customer_id, product_id),
    FOREIGN KEY (customer_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 5. Back-in-Stock & Price-Drop Alerts (FR-57)
CREATE TABLE IF NOT EXISTS stock_alerts (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    customer_id INT UNSIGNED NOT NULL,
    product_id INT UNSIGNED NOT NULL,
    alert_type ENUM('back_in_stock', 'price_drop') NOT NULL DEFAULT 'back_in_stock',
    target_price DECIMAL(10,2) NULL,
    is_notified TINYINT(1) NOT NULL DEFAULT 0,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    notified_at DATETIME NULL,
    FOREIGN KEY (customer_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
    INDEX idx_alert_product (product_id, is_notified)
) ENGINE=InnoDB;

-- 6. Product Variants (FR-59)
CREATE TABLE IF NOT EXISTS product_variants (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    product_id INT UNSIGNED NOT NULL,
    variant_name VARCHAR(100) NOT NULL, -- e.g. '250g', '500g', '1kg', 'Large', 'Blue'
    sku VARCHAR(60) NOT NULL UNIQUE,
    price DECIMAL(10,2) NOT NULL,
    stock_qty INT UNSIGNED NOT NULL DEFAULT 0,
    is_active TINYINT(1) NOT NULL DEFAULT 1,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
    INDEX idx_variant_product (product_id)
) ENGINE=InnoDB;

-- 7. Promotions & Flash Sales (FR-68, BR-28)
CREATE TABLE IF NOT EXISTS promotions (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    shop_id INT UNSIGNED NULL, -- NULL = platform promotion
    product_id INT UNSIGNED NOT NULL,
    title VARCHAR(150) NOT NULL,
    sale_price DECIMAL(10,2) NOT NULL,
    start_time DATETIME NOT NULL,
    end_time DATETIME NOT NULL,
    banner_image_url VARCHAR(255) NULL,
    is_active TINYINT(1) NOT NULL DEFAULT 1,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (shop_id) REFERENCES shops(id) ON DELETE CASCADE,
    FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
    INDEX idx_promo_time (start_time, end_time, is_active)
) ENGINE=InnoDB;

-- 8. Loyalty Accounts & Transactions (FR-62, BR-22)
CREATE TABLE IF NOT EXISTS loyalty_accounts (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    customer_id INT UNSIGNED NOT NULL UNIQUE,
    points_balance INT UNSIGNED NOT NULL DEFAULT 0,
    lifetime_points_earned INT UNSIGNED NOT NULL DEFAULT 0,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (customer_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS loyalty_transactions (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    customer_id INT UNSIGNED NOT NULL,
    order_id INT UNSIGNED NULL,
    type ENUM('earned', 'redeemed', 'refund_reversed', 'expired') NOT NULL,
    points INT NOT NULL,
    points_after INT UNSIGNED NOT NULL,
    description VARCHAR(255) NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (customer_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE SET NULL,
    INDEX idx_loyalty_customer (customer_id)
) ENGINE=InnoDB;

-- 9. Buyer-Seller In-App Chat Messages (FR-64, BR-23)
CREATE TABLE IF NOT EXISTS chat_messages (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    order_id INT UNSIGNED NULL,
    product_id INT UNSIGNED NULL,
    sender_id INT UNSIGNED NOT NULL,
    receiver_id INT UNSIGNED NOT NULL,
    message TEXT NOT NULL,
    is_read TINYINT(1) NOT NULL DEFAULT 0,
    is_reported TINYINT(1) NOT NULL DEFAULT 0,
    report_reason VARCHAR(255) NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE SET NULL,
    FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE SET NULL,
    FOREIGN KEY (sender_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (receiver_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_chat_conversation (sender_id, receiver_id, created_at)
) ENGINE=InnoDB;

-- 10. Privacy & Account Deletion Requests (FR-78, BR-25)
CREATE TABLE IF NOT EXISTS user_privacy_consents (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id INT UNSIGNED NOT NULL,
    consent_type VARCHAR(50) NOT NULL,
    granted TINYINT(1) NOT NULL DEFAULT 1,
    ip_address VARCHAR(45) NULL,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_consent_user (user_id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS account_deletion_requests (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id INT UNSIGNED NOT NULL,
    reason VARCHAR(255) NULL,
    status ENUM('pending', 'approved', 'rejected') NOT NULL DEFAULT 'pending',
    admin_notes VARCHAR(255) NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    resolved_at DATETIME NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 11. Alterations to Existing Tables for Phase 3
-- Add 2FA and Google OAuth to users
ALTER TABLE users 
    ADD COLUMN IF NOT EXISTS two_factor_secret VARCHAR(100) NULL,
    ADD COLUMN IF NOT EXISTS two_factor_enabled TINYINT(1) NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS google_id VARCHAR(100) NULL,
    ADD COLUMN IF NOT EXISTS notification_prefs JSON NULL;

-- Add Multi-Shop Parent Orders, Coupons, Loyalty, and Delivery Slots to orders
ALTER TABLE orders
    ADD COLUMN IF NOT EXISTS parent_order_id INT UNSIGNED NULL,
    ADD COLUMN IF NOT EXISTS coupon_id INT UNSIGNED NULL,
    ADD COLUMN IF NOT EXISTS coupon_code VARCHAR(50) NULL,
    ADD COLUMN IF NOT EXISTS loyalty_points_redeemed INT UNSIGNED NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS loyalty_discount DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    ADD COLUMN IF NOT EXISTS delivery_option ENUM('standard', 'express', 'store_pickup') NOT NULL DEFAULT 'standard',
    ADD COLUMN IF NOT EXISTS delivery_time_slot VARCHAR(50) NULL,
    ADD COLUMN IF NOT EXISTS zone_id INT UNSIGNED NULL,
    ADD INDEX IF NOT EXISTS idx_order_parent (parent_order_id);

-- Add photo reviews and abuse reporting to reviews
ALTER TABLE reviews
    ADD COLUMN IF NOT EXISTS review_photo_url VARCHAR(255) NULL,
    ADD COLUMN IF NOT EXISTS is_reported TINYINT(1) NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS is_verified_purchase TINYINT(1) NOT NULL DEFAULT 1;

-- Add photos to return_requests
ALTER TABLE return_requests
    ADD COLUMN IF NOT EXISTS return_photos JSON NULL;

-- Add featured and variant flags to products
ALTER TABLE products
    ADD COLUMN IF NOT EXISTS is_featured TINYINT(1) NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS has_variants TINYINT(1) NOT NULL DEFAULT 0;
