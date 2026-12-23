-- ========================================================
-- Shopping Wopping: Online Marketplace
-- Seed Data: Phase 1 & Phase 2 (Payments, Wallet, Finance)
-- Chakwal Local Marketplace Context
-- All pre-seeded accounts use Password: Password@123
-- ========================================================

USE uoc_marketplace;

SET FOREIGN_KEY_CHECKS = 0;
TRUNCATE TABLE seller_payouts;
TRUNCATE TABLE saved_payment_methods;
TRUNCATE TABLE wallet_transactions;
TRUNCATE TABLE wallets;
TRUNCATE TABLE refunds;
TRUNCATE TABLE payments;
TRUNCATE TABLE reviews;
TRUNCATE TABLE return_requests;
TRUNCATE TABLE order_status_history;
TRUNCATE TABLE order_items;
TRUNCATE TABLE orders;
TRUNCATE TABLE cart_items;
TRUNCATE TABLE carts;
TRUNCATE TABLE customer_addresses;
TRUNCATE TABLE products;
TRUNCATE TABLE categories;
TRUNCATE TABLE shops;
TRUNCATE TABLE password_resets;
TRUNCATE TABLE audit_logs;
TRUNCATE TABLE notifications;
TRUNCATE TABLE system_settings;
TRUNCATE TABLE users;
-- Tables that point at products: wipe them too so no stale rows can attach to future product ids.
SET @s = IF((SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name = 'product_variants') > 0, 'TRUNCATE TABLE product_variants', 'SELECT 1');
PREPARE st FROM @s; EXECUTE st; DEALLOCATE PREPARE st;
SET @s = IF((SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name = 'wishlists') > 0, 'TRUNCATE TABLE wishlists', 'SELECT 1');
PREPARE st FROM @s; EXECUTE st; DEALLOCATE PREPARE st;
SET @s = IF((SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name = 'stock_alerts') > 0, 'TRUNCATE TABLE stock_alerts', 'SELECT 1');
PREPARE st FROM @s; EXECUTE st; DEALLOCATE PREPARE st;
SET @s = IF((SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name = 'promotions') > 0, 'TRUNCATE TABLE promotions', 'SELECT 1');
PREPARE st FROM @s; EXECUTE st; DEALLOCATE PREPARE st;
SET @s = IF((SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name = 'chat_messages') > 0, 'TRUNCATE TABLE chat_messages', 'SELECT 1');
PREPARE st FROM @s; EXECUTE st; DEALLOCATE PREPARE st;
SET FOREIGN_KEY_CHECKS = 1;

-- 1. System Settings (Phase 1 & Phase 2)
INSERT INTO system_settings (setting_key, setting_value, description) VALUES
('base_delivery_fee', '150.00', 'Flat base delivery fee added to checkout total (PKR)'),
('cod_order_limit', '25000.00', 'Maximum allowed cart total for Cash on Delivery (PKR)'),
('session_idle_timeout_minutes', '30', 'Session inactivity auto-logout threshold in minutes'),
('max_failed_login_attempts', '5', 'Failed login attempts before account lock'),
('account_lockout_minutes', '15', 'Duration of account lock in minutes'),
('default_commission_rate', '5.00', 'Platform commission percentage (Phase 2)'),
('enable_cod', '1', 'Admin switch for Cash on Delivery (1=On, 0=Off)'),
('enable_card', '1', 'Admin switch for Debit/Credit Cards via hosted page'),
('enable_wallet', '1', 'Admin switch for Mobile Wallets (JazzCash/Easypaisa)'),
('enable_bank_qr', '1', 'Admin switch for Bank Transfer & Raast QR'),
('enable_store_wallet', '1', 'Admin switch for Store Wallet option'),
('online_payment_expiry_minutes', '30', 'Auto-cancellation window for unpaid online orders'),
('seller_payout_return_hold_days', '3', 'Hold duration before earnings become payable'),
('gateway_secret_key', 'uoc_marketplace_hmac_secret_2026_chakwal', 'Secret key for HMAC-SHA256 signatures');

-- 2. Users (Password: Password@123)
-- Hash: $2b$10$5IlSM7n2YrgZxFqBzxk0r.J37heZ4FDHmMqfWijyNXj/zeubve9wu
INSERT INTO users (id, name, email, phone, password_hash, role, status, language, failed_cod_count, is_high_risk) VALUES
(1, 'Mr. Bilal Umar (Admin)', 'admin@uocmarketplace.pk', '03001112233', '$2b$10$5IlSM7n2YrgZxFqBzxk0r.J37heZ4FDHmMqfWijyNXj/zeubve9wu', 'admin', 'active', 'en', 0, 0),
(2, 'Haji Muhammad Pehlwan', 'pehlwan@uocmarketplace.pk', '03015551122', '$2b$10$5IlSM7n2YrgZxFqBzxk0r.J37heZ4FDHmMqfWijyNXj/zeubve9wu', 'seller', 'active', 'en', 0, 0),
(3, 'Tariq Mehmood', 'almadina@uocmarketplace.pk', '03026663344', '$2b$10$5IlSM7n2YrgZxFqBzxk0r.J37heZ4FDHmMqfWijyNXj/zeubve9wu', 'seller', 'active', 'en', 0, 0),
(4, 'Chaudhry Arshad', 'dhani@uocmarketplace.pk', '03037774455', '$2b$10$5IlSM7n2YrgZxFqBzxk0r.J37heZ4FDHmMqfWijyNXj/zeubve9wu', 'seller', 'active', 'en', 0, 0),
(5, 'Kamran Malik', 'kamran@uocmarketplace.pk', '03048885566', '$2b$10$5IlSM7n2YrgZxFqBzxk0r.J37heZ4FDHmMqfWijyNXj/zeubve9wu', 'seller', 'active', 'en', 0, 0),
(8, 'Ali Ahmed (Customer 1)', 'customer1@uocmarketplace.pk', '0300-1112233', '$2b$10$5IlSM7n2YrgZxFqBzxk0r.J37heZ4FDHmMqfWijyNXj/zeubve9wu', 'customer', 'active', 'en', 0, 0),
(9, 'Ayesha Bibi (Customer 2)', 'customer2@uocmarketplace.pk', '03225556677', '$2b$10$5IlSM7n2YrgZxFqBzxk0r.J37heZ4FDHmMqfWijyNXj/zeubve9wu', 'customer', 'active', 'en', 0, 0),
(10, 'Bilal Asghar (Chakwal Auto Spares)', 'bilal.bike@cartaura.pk', '03051112233', '$2b$10$5IlSM7n2YrgZxFqBzxk0r.J37heZ4FDHmMqfWijyNXj/zeubve9wu', 'seller', 'active', 'en', 0, 0),
(11, 'Mian Naveed (Gulberg Home Decor)', 'naveed.decor@cartaura.pk', '03062223344', '$2b$10$5IlSM7n2YrgZxFqBzxk0r.J37heZ4FDHmMqfWijyNXj/zeubve9wu', 'seller', 'active', 'en', 0, 0),
(12, 'Dr. Faiza Razi (Al-Razi Glam)', 'faiza.glam@cartaura.pk', '03073334455', '$2b$10$5IlSM7n2YrgZxFqBzxk0r.J37heZ4FDHmMqfWijyNXj/zeubve9wu', 'seller', 'active', 'en', 0, 0),
(13, 'Saima Yasmin (Little Angels Baby)', 'saima.baby@cartaura.pk', '03084445566', '$2b$10$5IlSM7n2YrgZxFqBzxk0r.J37heZ4FDHmMqfWijyNXj/zeubve9wu', 'seller', 'active', 'en', 0, 0);

-- 4. Customer Store Wallets & Transactions (FR-49, BR-20)
INSERT INTO wallets (id, user_id, balance) VALUES
(1, 8, 5000.00), -- Ali has Rs. 5,000 wallet credit
(2, 9, 2000.00); -- Ayesha has Rs. 2,000 wallet credit

INSERT INTO wallet_transactions (wallet_id, user_id, type, amount, balance_after, reference_id, description) VALUES
(1, 8, 'top_up', 5000.00, 5000.00, 'TOPUP-202611-001', 'Initial welcome promotional top-up'),
(2, 9, 'top_up', 2000.00, 2000.00, 'TOPUP-202611-002', 'Initial welcome promotional top-up');

-- 5. Saved Payment Token (FR-50, BR-15) - Zero sensitive data!
INSERT INTO saved_payment_methods (id, customer_id, method_type, gateway_token, display_label, expiry_info, is_default) VALUES
(1, 8, 'card', 'tok_hbl_visa_4242_mock', 'HBL Visa •••• 4242', '12/28', 1);

-- 6. Shops
INSERT INTO shops (id, seller_id, name, slug, description, address, phone, approval_status, avg_rating, total_reviews) VALUES
(1, 2, 'Chakwal Asli Rewri Pehlwan House', 'pehlwan-rewri', 'Famous traditional Chakwal Rewri made with pure desi ghee and sesame seeds since 1968.', 'Shop #12, Pehlwan Chowk, Talagang Road, Chakwal', '03015551122', 'approved', 0.00, 0),
(2, 3, 'Al-Madina Mobile & Accessories', 'al-madina-mobiles', 'Quality smartphone chargers, fast cables, power banks and protective covers.', 'Bhaun Chowk Plaza, Shop 4, Chakwal', '03026663344', 'approved', 0.00, 0),
(3, 4, 'Dhani Organic Farms & Dairy', 'dhani-organic-farms', 'Pure Chakwal organic butter, wild berry honey and homemade farm pickles.', 'Dhani Farms Outlet, Rawalpindi Road, Chakwal', '03037774455', 'approved', 0.00, 0),
(4, 5, 'Malik Traditional Khussa & Cloth', 'malik-cloth-house', 'Handcrafted leather khussa shoes and unstitched seasonal fabrics.', 'Chappar Bazaar, Chakwal', '03048885566', 'pending', 0.00, 0),
(5, 10, 'Chakwal Auto Spares & Bike Zone', 'chakwal-auto-spares', 'Genuine motorcycle parts, LED headlights, lubricants, and riding accessories on Talagang Road.', 'Shop #4, Auto Market, Main Talagang Road, Chakwal', '03051112233', 'approved', 0.00, 0),
(6, 11, 'Gulberg Home Decor & Essentials', 'gulberg-home-decor', 'Modern room decor, luxury wall clocks, fairy lighting, cookware, and kitchen organizers.', 'Shop #18, Bhaun Chowk Shopping Complex, Chakwal', '03062223344', 'approved', 0.00, 0),
(7, 12, 'Al-Razi Cosmetics & Beauty Glam', 'al-razi-cosmetics', '100% original cosmetics, beauty palettes, velvet lipsticks, organic face washes, and serums.', 'Shop #22, Ladies Market Section, Chappar Bazaar, Chakwal', '03073334455', 'approved', 0.00, 0),
(8, 13, 'Little Angels Baby & Mother Care', 'little-angels-baby-care', 'Certified BPA-free baby feeder bottles, gentle wipes, silicone teethers, and infant essentials.', 'DHQ Hospital Road, Near City Care Clinic, Chakwal', '03084445566', 'approved', 0.00, 0);

-- 7. Categories
INSERT INTO categories (id, name, slug, description, commission_rate) VALUES
(1, 'Chakwal Sweets & Rewri', 'chakwal-sweets-rewri', 'Authentic sweets, khasta rewri and traditional halwa from Chakwal heritage shops.', 5.00),
(2, 'Mobiles & Accessories', 'mobiles-accessories', 'Smart devices, charging cables, adapters and audio gear.', 6.50),
(3, 'Organic Farm & Grocery', 'organic-farm-grocery', 'Pure desi ghee, wild honey, farm fresh butter and pickles.', 4.00),
(4, 'Apparel & Footwear', 'apparel-footwear', 'Traditional dress materials, khussa footwear and daily wear.', 8.00),
(5, 'Home & Hardware', 'home-hardware', 'Tools, kitchenware and general household supplies.', 5.00),
(6, 'Bike Parts & Auto Care', 'bike-parts-auto-care', 'Motorcycle spare parts, LED lights, engine oils, helmets and bike accessories.', 6.00),
(7, 'Home Decor & Living', 'home-decor-living', 'Artisan wall clocks, aesthetic lamps, fairy lights, vases and home accents.', 7.00),
(8, 'Kitchen & Daily Essentials', 'kitchen-daily-essentials', 'Cookware, non-stick pans, revolving spice racks, thermal flasks and household goods.', 5.50),
(9, 'Beauty, Cosmetics & Makeup', 'beauty-cosmetics-makeup', 'Professional makeup kits, velvet lipsticks, organic face wash and skincare.', 8.50),
(10, 'Baby Care & Maternity', 'baby-care-maternity', 'BPA-free baby feeder bottles, silicone pacifiers, organic wet wipes and baby bath care.', 5.00);

-- 8. Products: NONE. The catalog starts empty; sellers add products from their dashboard.

-- 9. Customer Saved Addresses
INSERT INTO customer_addresses (id, customer_id, recipient_name, phone, address_line, city, landmark, is_default) VALUES
(1, 8, 'Ali Ahmed', '0300-1112233', 'House #14, Street 3, Mohallah Line Park', 'Chakwal', 'Near Govt Post Graduate College', 1),
(2, 9, 'Ayesha Bibi', '03225556677', 'Flat 202, Al-Rehman Heights, Pinwal Road', 'Chakwal', 'Opposite DHQ Hospital Gate 2', 1);

-- 10. Orders / reviews: NONE (the demo orders pointed at products that no longer exist).

-- 12. Audit Logs
INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details) VALUES
(1, 'SYSTEM_INIT', 'platform', '1', '{"message": "Phase 2 Database and seed data initialized successfully"}');

-- Two extra approved seller shops (Apparel & Footwear, Home & Hardware) - shops only, no products.
-- (Existing shop 4 stays 'pending' so the vendor-approval demo keeps working.)
INSERT INTO users (id, name, email, phone, password_hash, role, status, language, failed_cod_count, is_high_risk) VALUES
(14, 'Sana Iqbal (Chakwal Fashion & Footwear)', 'sana.fashion@uocmarketplace.pk', '03091112233', '$2b$10$5IlSM7n2YrgZxFqBzxk0r.J37heZ4FDHmMqfWijyNXj/zeubve9wu', 'seller', 'active', 'en', 0, 0),
(15, 'Rana Ejaz (Chakwal Hardware Mart)', 'rana.hardware@uocmarketplace.pk', '03092223344', '$2b$10$5IlSM7n2YrgZxFqBzxk0r.J37heZ4FDHmMqfWijyNXj/zeubve9wu', 'seller', 'active', 'en', 0, 0)
ON DUPLICATE KEY UPDATE name=VALUES(name), phone=VALUES(phone), status=VALUES(status);

INSERT INTO shops (id, seller_id, name, slug, description, address, phone, approval_status, avg_rating, total_reviews) VALUES
(9, 14, 'Chakwal Fashion & Footwear House', 'chakwal-fashion-footwear', 'Handmade khussa, peshawari chappal, unstitched fabrics, shawls and ready-to-wear for the whole family.', 'Shop #9, Chappar Bazaar, Chakwal', '03091112233', 'approved', 0.00, 0),
(10, 15, 'Chakwal Hardware & Tools Mart', 'chakwal-hardware-tools-mart', 'Hand tools, power tools, paints, locks, lighting and electrical supplies for homes and workshops.', 'Shop #31, Talagang Road Hardware Market, Chakwal', '03092223344', 'approved', 0.00, 0)
ON DUPLICATE KEY UPDATE name=VALUES(name), description=VALUES(description), address=VALUES(address), phone=VALUES(phone), approval_status=VALUES(approval_status);

-- <<< END extra shops ---------------------------
