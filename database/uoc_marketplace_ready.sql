-- MariaDB dump 10.19  Distrib 10.11.14-MariaDB, for debian-linux-gnu (x86_64)
--
-- Host: localhost    Database: uoc_marketplace
-- ------------------------------------------------------
-- Server version	10.11.14-MariaDB-0ubuntu0.24.04.1

/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!40101 SET NAMES utf8mb4 */;
/*!40103 SET @OLD_TIME_ZONE=@@TIME_ZONE */;
/*!40103 SET TIME_ZONE='+00:00' */;
/*!40014 SET @OLD_UNIQUE_CHECKS=@@UNIQUE_CHECKS, UNIQUE_CHECKS=0 */;
/*!40014 SET @OLD_FOREIGN_KEY_CHECKS=@@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS=0 */;
/*!40101 SET @OLD_SQL_MODE=@@SQL_MODE, SQL_MODE='NO_AUTO_VALUE_ON_ZERO' */;
/*!40111 SET @OLD_SQL_NOTES=@@SQL_NOTES, SQL_NOTES=0 */;

--
-- Table structure for table `account_deletion_requests`
--

DROP TABLE IF EXISTS `account_deletion_requests`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `account_deletion_requests` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `user_id` int(10) unsigned NOT NULL,
  `reason` varchar(255) DEFAULT NULL,
  `status` enum('pending','approved','rejected') NOT NULL DEFAULT 'pending',
  `admin_notes` varchar(255) DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  `resolved_at` datetime DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `user_id` (`user_id`),
  CONSTRAINT `account_deletion_requests_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `account_deletion_requests`
--

LOCK TABLES `account_deletion_requests` WRITE;
/*!40000 ALTER TABLE `account_deletion_requests` DISABLE KEYS */;
/*!40000 ALTER TABLE `account_deletion_requests` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `audit_logs`
--

DROP TABLE IF EXISTS `audit_logs`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `audit_logs` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `user_id` int(10) unsigned DEFAULT NULL,
  `action` varchar(100) NOT NULL,
  `entity_type` varchar(50) NOT NULL,
  `entity_id` varchar(50) DEFAULT NULL,
  `ip_address` varchar(45) DEFAULT NULL,
  `user_agent` varchar(255) DEFAULT NULL,
  `details` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`details`)),
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `user_id` (`user_id`),
  KEY `idx_audit_action_time` (`action`,`created_at`),
  KEY `idx_audit_entity` (`entity_type`,`entity_id`),
  CONSTRAINT `audit_logs_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `audit_logs`
--

LOCK TABLES `audit_logs` WRITE;
/*!40000 ALTER TABLE `audit_logs` DISABLE KEYS */;
/*!40000 ALTER TABLE `audit_logs` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `cart_items`
--

DROP TABLE IF EXISTS `cart_items`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `cart_items` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `cart_id` int(10) unsigned NOT NULL,
  `product_id` int(10) unsigned NOT NULL,
  `quantity` int(10) unsigned NOT NULL DEFAULT 1,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  `updated_at` datetime NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_cart_product` (`cart_id`,`product_id`),
  KEY `product_id` (`product_id`),
  CONSTRAINT `cart_items_ibfk_1` FOREIGN KEY (`cart_id`) REFERENCES `carts` (`id`) ON DELETE CASCADE,
  CONSTRAINT `cart_items_ibfk_2` FOREIGN KEY (`product_id`) REFERENCES `products` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `cart_items`
--

LOCK TABLES `cart_items` WRITE;
/*!40000 ALTER TABLE `cart_items` DISABLE KEYS */;
/*!40000 ALTER TABLE `cart_items` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `carts`
--

DROP TABLE IF EXISTS `carts`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `carts` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `customer_id` int(10) unsigned NOT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  `updated_at` datetime NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `customer_id` (`customer_id`),
  CONSTRAINT `carts_ibfk_1` FOREIGN KEY (`customer_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `carts`
--

LOCK TABLES `carts` WRITE;
/*!40000 ALTER TABLE `carts` DISABLE KEYS */;
/*!40000 ALTER TABLE `carts` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `categories`
--

DROP TABLE IF EXISTS `categories`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `categories` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `name` varchar(100) NOT NULL,
  `slug` varchar(120) NOT NULL,
  `description` varchar(255) DEFAULT NULL,
  `image_url` varchar(255) DEFAULT NULL,
  `commission_rate` decimal(5,2) NOT NULL DEFAULT 5.00,
  `is_active` tinyint(1) NOT NULL DEFAULT 1,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `name` (`name`),
  UNIQUE KEY `slug` (`slug`)
) ENGINE=InnoDB AUTO_INCREMENT=11 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `categories`
--

LOCK TABLES `categories` WRITE;
/*!40000 ALTER TABLE `categories` DISABLE KEYS */;
INSERT INTO `categories` VALUES
(1,'Chakwal Sweets & Rewri','chakwal-sweets-rewri','Authentic sweets, khasta rewri and traditional halwa from Chakwal heritage shops.',NULL,5.00,1,'2026-12-12 07:11:55'),
(2,'Mobiles & Accessories','mobiles-accessories','Smart devices, charging cables, adapters and audio gear.',NULL,6.50,1,'2026-12-12 07:11:55'),
(3,'Organic Farm & Grocery','organic-farm-grocery','Pure desi ghee, wild honey, farm fresh butter and pickles.',NULL,4.00,1,'2026-12-12 07:11:55'),
(4,'Apparel & Footwear','apparel-footwear','Traditional dress materials, khussa footwear and daily wear.',NULL,8.00,1,'2026-12-12 07:11:55'),
(5,'Home & Hardware','home-hardware','Tools, kitchenware and general household supplies.',NULL,5.00,1,'2026-12-12 07:11:55'),
(6,'Bike Parts & Auto Care','bike-parts-auto-care','Motorcycle spare parts, LED lights, engine oils, helmets and bike accessories.',NULL,6.00,1,'2026-12-12 07:11:55'),
(7,'Home Decor & Living','home-decor-living','Artisan wall clocks, aesthetic lamps, fairy lights, vases and home accents.',NULL,7.00,1,'2026-12-12 07:11:55'),
(8,'Kitchen & Daily Essentials','kitchen-daily-essentials','Cookware, non-stick pans, revolving spice racks, thermal flasks and household goods.',NULL,5.50,1,'2026-12-12 07:11:55'),
(9,'Beauty, Cosmetics & Makeup','beauty-cosmetics-makeup','Professional makeup kits, velvet lipsticks, organic face wash and skincare.',NULL,8.50,1,'2026-12-12 07:11:55'),
(10,'Baby Care & Maternity','baby-care-maternity','BPA-free baby feeder bottles, silicone pacifiers, organic wet wipes and baby bath care.',NULL,5.00,1,'2026-12-12 07:11:55');
/*!40000 ALTER TABLE `categories` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `chat_messages`
--

DROP TABLE IF EXISTS `chat_messages`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `chat_messages` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `order_id` int(10) unsigned DEFAULT NULL,
  `product_id` int(10) unsigned DEFAULT NULL,
  `sender_id` int(10) unsigned NOT NULL,
  `receiver_id` int(10) unsigned NOT NULL,
  `message` text NOT NULL,
  `is_read` tinyint(1) NOT NULL DEFAULT 0,
  `is_reported` tinyint(1) NOT NULL DEFAULT 0,
  `report_reason` varchar(255) DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `order_id` (`order_id`),
  KEY `product_id` (`product_id`),
  KEY `receiver_id` (`receiver_id`),
  KEY `idx_chat_conversation` (`sender_id`,`receiver_id`,`created_at`)
) ENGINE=InnoDB AUTO_INCREMENT=2 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `chat_messages`
--

LOCK TABLES `chat_messages` WRITE;
/*!40000 ALTER TABLE `chat_messages` DISABLE KEYS */;
INSERT INTO `chat_messages` VALUES
(1,4,NULL,8,16,'hi how are you',0,0,NULL,'2026-12-13 09:43:25');
/*!40000 ALTER TABLE `chat_messages` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `coupon_usages`
--

DROP TABLE IF EXISTS `coupon_usages`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `coupon_usages` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `coupon_id` int(10) unsigned NOT NULL,
  `user_id` int(10) unsigned NOT NULL,
  `order_id` int(10) unsigned NOT NULL,
  `discount_applied` decimal(10,2) NOT NULL,
  `used_at` datetime NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `user_id` (`user_id`),
  KEY `order_id` (`order_id`),
  KEY `idx_coupon_user` (`coupon_id`,`user_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `coupon_usages`
--

LOCK TABLES `coupon_usages` WRITE;
/*!40000 ALTER TABLE `coupon_usages` DISABLE KEYS */;
/*!40000 ALTER TABLE `coupon_usages` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `coupons`
--

DROP TABLE IF EXISTS `coupons`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `coupons` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `code` varchar(50) NOT NULL,
  `shop_id` int(10) unsigned DEFAULT NULL,
  `discount_type` enum('percent','fixed') NOT NULL DEFAULT 'percent',
  `discount_value` decimal(10,2) NOT NULL,
  `min_order_amount` decimal(10,2) NOT NULL DEFAULT 0.00,
  `max_discount_amount` decimal(10,2) DEFAULT NULL,
  `usage_limit_total` int(10) unsigned DEFAULT NULL,
  `usage_limit_per_user` int(10) unsigned NOT NULL DEFAULT 1,
  `used_count` int(10) unsigned NOT NULL DEFAULT 0,
  `start_date` datetime NOT NULL DEFAULT current_timestamp(),
  `expiry_date` datetime NOT NULL,
  `is_active` tinyint(1) NOT NULL DEFAULT 1,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `code` (`code`),
  KEY `shop_id` (`shop_id`),
  KEY `idx_coupon_code` (`code`,`is_active`)
) ENGINE=InnoDB AUTO_INCREMENT=2 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `coupons`
--

LOCK TABLES `coupons` WRITE;
/*!40000 ALTER TABLE `coupons` DISABLE KEYS */;
INSERT INTO `coupons` VALUES
(1,'TESTPROMO_1797505700818',NULL,'percent',20.00,1000.00,500.00,NULL,1,0,'2026-12-17 16:08:20','2026-12-24 16:08:20',1,'2026-12-17 16:08:20');
/*!40000 ALTER TABLE `coupons` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `customer_addresses`
--

DROP TABLE IF EXISTS `customer_addresses`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `customer_addresses` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `customer_id` int(10) unsigned NOT NULL,
  `recipient_name` varchar(100) NOT NULL,
  `phone` varchar(20) NOT NULL,
  `address_line` varchar(255) NOT NULL,
  `city` varchar(100) NOT NULL DEFAULT 'Chakwal',
  `landmark` varchar(150) DEFAULT NULL,
  `is_default` tinyint(1) NOT NULL DEFAULT 0,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `customer_id` (`customer_id`)
) ENGINE=InnoDB AUTO_INCREMENT=3 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `customer_addresses`
--

LOCK TABLES `customer_addresses` WRITE;
/*!40000 ALTER TABLE `customer_addresses` DISABLE KEYS */;
INSERT INTO `customer_addresses` VALUES
(1,8,'Ali Ahmed','0300-1112233','House #14, Street 3, Mohallah Line Park','Chakwal','Near Govt Post Graduate College',1,'2026-12-12 07:11:55'),
(2,9,'Ayesha Bibi','03225556677','Flat 202, Al-Rehman Heights, Pinwal Road','Chakwal','Opposite DHQ Hospital Gate 2',1,'2026-12-12 07:11:55');
/*!40000 ALTER TABLE `customer_addresses` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `delivery_zones`
--

DROP TABLE IF EXISTS `delivery_zones`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `delivery_zones` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `name` varchar(100) NOT NULL,
  `city` varchar(100) NOT NULL DEFAULT 'Chakwal',
  `delivery_fee` decimal(10,2) NOT NULL DEFAULT 150.00,
  `free_delivery_minimum` decimal(10,2) DEFAULT NULL,
  `estimated_delivery_time` varchar(50) NOT NULL DEFAULT '45-90 mins',
  `is_active` tinyint(1) NOT NULL DEFAULT 1,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=12 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `delivery_zones`
--

LOCK TABLES `delivery_zones` WRITE;
/*!40000 ALTER TABLE `delivery_zones` DISABLE KEYS */;
INSERT INTO `delivery_zones` VALUES
(1,'Chakwal City Centre','Chakwal',150.00,2000.00,'30-45 mins',1,'2026-12-02 20:46:28'),
(2,'Dhudial / UOC Campus','Chakwal',200.00,2500.00,'45-60 mins',1,'2026-12-02 20:46:28'),
(3,'Choa Saidan Shah','Chakwal',300.00,4000.00,'60-90 mins',1,'2026-12-02 20:46:28'),
(4,'Kallar Kahar','Chakwal',350.00,5000.00,'60-90 mins',1,'2026-12-02 20:46:28'),
(5,'Islamabad & Rawalpindi (Twin Cities)','Islamabad / Rawalpindi',200.00,3000.00,'1-2 Days',1,'2026-12-02 20:46:28'),
(6,'Lahore & Central Punjab','Lahore',220.00,3500.00,'2-3 Days',1,'2026-12-02 20:46:28'),
(7,'Faisalabad & Sialkot / Gujranwala','Faisalabad / Gujranwala',220.00,3500.00,'2-3 Days',1,'2026-12-02 20:46:28'),
(8,'Karachi & Sindh Major Hubs','Karachi / Sindh',250.00,4000.00,'3-4 Days',1,'2026-12-02 20:46:28'),
(9,'Peshawar & KPK Region','Peshawar / KPK',250.00,4000.00,'2-4 Days',1,'2026-12-02 20:46:28'),
(10,'Quetta & Balochistan','Quetta / Balochistan',280.00,5000.00,'3-5 Days',1,'2026-12-02 20:46:28'),
(11,'All Other Cities across Pakistan (Nationwide Delivery)','Pakistan Nationwide',250.00,4000.00,'2-4 Days',1,'2026-12-02 20:46:28');
/*!40000 ALTER TABLE `delivery_zones` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `loyalty_accounts`
--

DROP TABLE IF EXISTS `loyalty_accounts`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `loyalty_accounts` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `customer_id` int(10) unsigned NOT NULL,
  `points_balance` int(10) unsigned NOT NULL DEFAULT 0,
  `lifetime_points_earned` int(10) unsigned NOT NULL DEFAULT 0,
  `updated_at` datetime NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `customer_id` (`customer_id`)
) ENGINE=InnoDB AUTO_INCREMENT=3 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `loyalty_accounts`
--

LOCK TABLES `loyalty_accounts` WRITE;
/*!40000 ALTER TABLE `loyalty_accounts` DISABLE KEYS */;
INSERT INTO `loyalty_accounts` VALUES
(1,9,11,11,'2026-12-14 08:42:23'),
(2,4,35,35,'2026-12-17 16:08:20');
/*!40000 ALTER TABLE `loyalty_accounts` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `loyalty_transactions`
--

DROP TABLE IF EXISTS `loyalty_transactions`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `loyalty_transactions` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `customer_id` int(10) unsigned NOT NULL,
  `order_id` int(10) unsigned DEFAULT NULL,
  `type` enum('earned','redeemed','refund_reversed','expired') NOT NULL,
  `points` int(11) NOT NULL,
  `points_after` int(10) unsigned NOT NULL,
  `description` varchar(255) NOT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `order_id` (`order_id`),
  KEY `idx_loyalty_customer` (`customer_id`)
) ENGINE=InnoDB AUTO_INCREMENT=3 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `loyalty_transactions`
--

LOCK TABLES `loyalty_transactions` WRITE;
/*!40000 ALTER TABLE `loyalty_transactions` DISABLE KEYS */;
INSERT INTO `loyalty_transactions` VALUES
(1,9,2,'earned',11,11,'Earned 11 loyalty points for Order #2','2026-12-14 08:42:23'),
(2,4,1,'earned',35,35,'Earned 35 loyalty points for Order #1','2026-12-17 16:08:20');
/*!40000 ALTER TABLE `loyalty_transactions` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `notifications`
--

DROP TABLE IF EXISTS `notifications`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `notifications` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `user_id` int(10) unsigned NOT NULL,
  `title` varchar(150) NOT NULL,
  `message` text NOT NULL,
  `channel` enum('app','email','sms') NOT NULL DEFAULT 'app',
  `is_read` tinyint(1) NOT NULL DEFAULT 0,
  `link_url` varchar(255) DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `idx_user_unread` (`user_id`,`is_read`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `notifications`
--

LOCK TABLES `notifications` WRITE;
/*!40000 ALTER TABLE `notifications` DISABLE KEYS */;
/*!40000 ALTER TABLE `notifications` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `order_items`
--

DROP TABLE IF EXISTS `order_items`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `order_items` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `order_id` int(10) unsigned NOT NULL,
  `product_id` int(10) unsigned NOT NULL,
  `product_name` varchar(200) NOT NULL,
  `unit_price` decimal(10,2) NOT NULL,
  `quantity` int(10) unsigned NOT NULL,
  `subtotal` decimal(10,2) NOT NULL,
  PRIMARY KEY (`id`),
  KEY `order_id` (`order_id`),
  KEY `product_id` (`product_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `order_items`
--

LOCK TABLES `order_items` WRITE;
/*!40000 ALTER TABLE `order_items` DISABLE KEYS */;
/*!40000 ALTER TABLE `order_items` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `order_status_history`
--

DROP TABLE IF EXISTS `order_status_history`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `order_status_history` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `order_id` int(10) unsigned NOT NULL,
  `old_status` varchar(40) DEFAULT NULL,
  `new_status` varchar(40) NOT NULL,
  `notes` varchar(255) DEFAULT NULL,
  `changed_by_user_id` int(10) unsigned NOT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `order_id` (`order_id`),
  KEY `changed_by_user_id` (`changed_by_user_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `order_status_history`
--

LOCK TABLES `order_status_history` WRITE;
/*!40000 ALTER TABLE `order_status_history` DISABLE KEYS */;
/*!40000 ALTER TABLE `order_status_history` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `orders`
--

DROP TABLE IF EXISTS `orders`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `orders` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `order_number` varchar(30) NOT NULL,
  `customer_id` int(10) unsigned NOT NULL,
  `shop_id` int(10) unsigned DEFAULT NULL,
  `status` enum('awaiting_payment','placed','confirmed','packed','rider_assigned','in_transit','delayed','delivered','delivery_failed','cancelled','rejected','payment_expired','return_requested','return_accepted','return_rejected','closed') NOT NULL DEFAULT 'placed',
  `payment_method` enum('cod','card','wallet','bank_qr','store_wallet') NOT NULL DEFAULT 'cod',
  `payment_status` enum('pending','paid','failed','refunded','partially_refunded') NOT NULL DEFAULT 'pending',
  `item_total` decimal(10,2) NOT NULL,
  `delivery_fee` decimal(10,2) NOT NULL DEFAULT 150.00,
  `commission_rate` decimal(5,2) NOT NULL DEFAULT 5.00,
  `commission_amount` decimal(10,2) NOT NULL DEFAULT 0.00,
  `discount_amount` decimal(10,2) NOT NULL DEFAULT 0.00,
  `total_amount` decimal(10,2) NOT NULL,
  `recipient_name` varchar(100) NOT NULL,
  `recipient_phone` varchar(20) NOT NULL,
  `shipping_address` text NOT NULL,
  `shipping_city` varchar(100) NOT NULL DEFAULT 'Chakwal',
  `delivery_notes` varchar(255) DEFAULT NULL,
  `rider_id` int(10) unsigned DEFAULT NULL,
  `cancellation_reason` varchar(255) DEFAULT NULL,
  `rejection_reason` varchar(255) DEFAULT NULL,
  `return_pickup_status` enum('none','pending_pickup','picked_up','returned_to_shop') NOT NULL DEFAULT 'none',
  `placed_at` datetime NOT NULL DEFAULT current_timestamp(),
  `confirmed_at` datetime DEFAULT NULL,
  `packed_at` datetime DEFAULT NULL,
  `dispatched_at` datetime DEFAULT NULL,
  `delivered_at` datetime DEFAULT NULL,
  `paid_at` datetime DEFAULT NULL,
  `payment_expires_at` datetime DEFAULT NULL,
  `cancelled_at` datetime DEFAULT NULL,
  `payout_id` int(10) unsigned DEFAULT NULL,
  `parent_order_id` int(10) unsigned DEFAULT NULL,
  `coupon_id` int(10) unsigned DEFAULT NULL,
  `coupon_code` varchar(50) DEFAULT NULL,
  `loyalty_points_redeemed` int(10) unsigned NOT NULL DEFAULT 0,
  `loyalty_discount` decimal(10,2) NOT NULL DEFAULT 0.00,
  `delivery_option` enum('standard','express','store_pickup') NOT NULL DEFAULT 'standard',
  `delivery_time_slot` varchar(50) DEFAULT NULL,
  `zone_id` int(10) unsigned DEFAULT NULL,
  `delivered_by_seller` tinyint(1) NOT NULL DEFAULT 0,
  PRIMARY KEY (`id`),
  UNIQUE KEY `order_number` (`order_number`),
  KEY `idx_order_status` (`status`),
  KEY `idx_order_customer` (`customer_id`),
  KEY `idx_order_shop` (`shop_id`),
  KEY `idx_order_rider` (`rider_id`),
  KEY `idx_order_parent` (`parent_order_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `orders`
--

LOCK TABLES `orders` WRITE;
/*!40000 ALTER TABLE `orders` DISABLE KEYS */;
/*!40000 ALTER TABLE `orders` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `password_resets`
--

DROP TABLE IF EXISTS `password_resets`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `password_resets` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `user_id` int(10) unsigned NOT NULL,
  `token_hash` varchar(255) NOT NULL,
  `expires_at` datetime NOT NULL,
  `used` tinyint(1) NOT NULL DEFAULT 0,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `user_id` (`user_id`),
  KEY `idx_token` (`token_hash`,`used`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `password_resets`
--

LOCK TABLES `password_resets` WRITE;
/*!40000 ALTER TABLE `password_resets` DISABLE KEYS */;
/*!40000 ALTER TABLE `password_resets` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `payments`
--

DROP TABLE IF EXISTS `payments`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `payments` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `order_id` int(10) unsigned NOT NULL,
  `customer_id` int(10) unsigned NOT NULL,
  `payment_method` enum('cod','card','wallet','bank_qr','store_wallet') NOT NULL,
  `amount` decimal(10,2) NOT NULL,
  `status` enum('pending','paid','failed','refunded','partially_refunded') NOT NULL DEFAULT 'pending',
  `gateway_reference` varchar(100) DEFAULT NULL,
  `gateway_token` varchar(100) DEFAULT NULL,
  `idempotency_key` varchar(100) NOT NULL,
  `failure_reason` varchar(255) DEFAULT NULL,
  `paid_at` datetime DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  `updated_at` datetime NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `idempotency_key` (`idempotency_key`),
  KEY `customer_id` (`customer_id`),
  KEY `idx_pay_order` (`order_id`),
  KEY `idx_pay_idempotency` (`idempotency_key`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `payments`
--

LOCK TABLES `payments` WRITE;
/*!40000 ALTER TABLE `payments` DISABLE KEYS */;
/*!40000 ALTER TABLE `payments` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `product_variants`
--

DROP TABLE IF EXISTS `product_variants`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `product_variants` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `product_id` int(10) unsigned NOT NULL,
  `variant_name` varchar(100) NOT NULL,
  `sku` varchar(60) NOT NULL,
  `price` decimal(10,2) NOT NULL,
  `stock_qty` int(10) unsigned NOT NULL DEFAULT 0,
  `is_active` tinyint(1) NOT NULL DEFAULT 1,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `sku` (`sku`),
  KEY `idx_variant_product` (`product_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `product_variants`
--

LOCK TABLES `product_variants` WRITE;
/*!40000 ALTER TABLE `product_variants` DISABLE KEYS */;
/*!40000 ALTER TABLE `product_variants` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `products`
--

DROP TABLE IF EXISTS `products`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `products` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `shop_id` int(10) unsigned NOT NULL,
  `category_id` int(10) unsigned NOT NULL,
  `name` varchar(200) NOT NULL,
  `slug` varchar(220) NOT NULL,
  `description` text NOT NULL,
  `sku` varchar(60) NOT NULL,
  `price` decimal(10,2) NOT NULL,
  `sale_price` decimal(10,2) DEFAULT NULL,
  `stock_qty` int(11) NOT NULL DEFAULT 0,
  `low_stock_threshold` int(11) NOT NULL DEFAULT 5,
  `image_url` varchar(255) DEFAULT '/images/product-default.png',
  `is_active` tinyint(1) NOT NULL DEFAULT 1,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  `updated_at` datetime NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  `is_featured` tinyint(1) NOT NULL DEFAULT 0,
  `has_variants` tinyint(1) NOT NULL DEFAULT 0,
  `model_3d_url` varchar(255) DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `sku` (`sku`),
  KEY `idx_prod_shop` (`shop_id`),
  KEY `idx_prod_category` (`category_id`),
  KEY `idx_prod_active_stock` (`is_active`,`stock_qty`)
) ENGINE=InnoDB AUTO_INCREMENT=14 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `products`
--

LOCK TABLES `products` WRITE;
/*!40000 ALTER TABLE `products` DISABLE KEYS */;
INSERT INTO `products` VALUES
(1,2,2,'Wireless Earbuds','wireless-earbuds-my-001','True wireless earbuds with charging case.','MY-001',3499.00,3149.10,25,5,'/images/my-products/MY-001.jpg',1,'2026-12-25 03:33:12','2026-12-25 03:33:13',0,0,NULL),
(2,2,2,'20W USB-C Fast Charger','20w-usb-c-fast-charger-my-002','Compact wall charger for fast phone charging.','MY-002',1499.00,1349.10,40,5,'/images/my-products/MY-002.jpg',1,'2026-12-25 03:33:12','2026-12-25 03:33:13',0,0,NULL),
(3,2,2,'Braided USB-C Cable','braided-usb-c-cable-my-003','Durable braided charging and data cable.','MY-003',699.00,629.10,60,5,'/images/my-products/MY-003.jpg',1,'2026-12-25 03:33:12','2026-12-25 03:33:13',0,0,NULL),
(4,2,2,'Anker Power Bank','anker-power-bank-my-004','Portable battery with USB-A and USB-C ports.','MY-004',5999.00,5399.10,18,5,'/images/my-products/MY-004.jpg',1,'2026-12-25 03:33:12','2026-12-25 03:33:13',0,0,NULL),
(5,2,2,'Silicone Phone Case','silicone-phone-case-my-005','Soft protective back cover in navy blue.','MY-005',999.00,899.10,35,5,'/images/my-products/MY-005.jpg',1,'2026-12-25 03:33:12','2026-12-25 03:33:13',0,0,NULL),
(6,2,2,'Tempered Glass Screen Protector','tempered-glass-screen-protector-my-006','Clear scratch-resistant screen guard.','MY-006',499.00,449.10,80,5,'/images/my-products/MY-006.jpg',1,'2026-12-25 03:33:12','2026-12-25 03:33:13',0,0,NULL),
(7,2,2,'Car Phone Holder','car-phone-holder-my-007','Adjustable dashboard and windscreen mount.','MY-007',1299.00,1169.10,22,5,'/images/my-products/MY-007.jpg',1,'2026-12-25 03:33:12','2026-12-25 03:33:13',0,0,NULL),
(8,2,2,'Aluminium Phone Stand','aluminium-phone-stand-my-008','Foldable desk stand for phones and small tablets.','MY-008',899.00,809.10,30,5,'/images/my-products/MY-008.jpg',1,'2026-12-25 03:33:12','2026-12-25 03:33:13',0,0,NULL),
(9,2,2,'Selfie Stick Tripod','selfie-stick-tripod-my-009','Extendable selfie stick with phone clamp.','MY-009',1599.00,1439.10,20,5,'/images/my-products/MY-009.jpg',1,'2026-12-25 03:33:12','2026-12-25 03:33:13',0,0,NULL),
(10,2,2,'Bluetooth Speaker','bluetooth-speaker-my-010','Portable cylindrical wireless speaker.','MY-010',3999.00,3599.10,15,5,'/images/my-products/MY-010.jpg',1,'2026-12-25 03:33:12','2026-12-25 03:33:13',0,0,NULL),
(11,2,2,'Smart Watch','smart-watch-my-011','Square-dial smart watch with black strap.','MY-011',4999.00,4499.10,14,5,'/images/my-products/MY-011.jpg',1,'2026-12-25 03:33:12','2026-12-25 03:33:13',0,0,NULL),
(12,2,2,'Wired Earphones','wired-earphones-my-012','In-ear earphones with inline microphone.','MY-012',599.00,539.10,50,5,'/images/my-products/MY-012.jpg',1,'2026-12-25 03:33:12','2026-12-25 03:33:13',0,0,NULL),
(13,2,2,'LED Ring Light with Tripod','led-ring-light-with-tripod-my-013','Ring light for video calls and content creation.','MY-013',2499.00,2249.10,12,5,'/images/my-products/MY-013.jpg',1,'2026-12-25 03:33:12','2026-12-25 03:33:13',0,0,NULL);
/*!40000 ALTER TABLE `products` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `refunds`
--

DROP TABLE IF EXISTS `refunds`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `refunds` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `order_id` int(10) unsigned NOT NULL,
  `payment_id` int(10) unsigned DEFAULT NULL,
  `customer_id` int(10) unsigned NOT NULL,
  `amount` decimal(10,2) NOT NULL,
  `refund_method` enum('original_method','store_wallet','cash') NOT NULL,
  `status` enum('pending','approved','processed','rejected') NOT NULL DEFAULT 'pending',
  `reason` varchar(255) NOT NULL,
  `gateway_refund_ref` varchar(100) DEFAULT NULL,
  `processed_by_admin_id` int(10) unsigned DEFAULT NULL,
  `processed_at` datetime DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `payment_id` (`payment_id`),
  KEY `customer_id` (`customer_id`),
  KEY `processed_by_admin_id` (`processed_by_admin_id`),
  KEY `idx_refund_order` (`order_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `refunds`
--

LOCK TABLES `refunds` WRITE;
/*!40000 ALTER TABLE `refunds` DISABLE KEYS */;
/*!40000 ALTER TABLE `refunds` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `return_requests`
--

DROP TABLE IF EXISTS `return_requests`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `return_requests` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `order_id` int(10) unsigned NOT NULL,
  `customer_id` int(10) unsigned NOT NULL,
  `reason` varchar(100) NOT NULL,
  `details` text NOT NULL,
  `decision` enum('pending','approved','rejected') NOT NULL DEFAULT 'pending',
  `admin_notes` varchar(255) DEFAULT NULL,
  `decided_by_admin_id` int(10) unsigned DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  `decided_at` datetime DEFAULT NULL,
  `return_photos` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`return_photos`)),
  `rider_id` int(10) unsigned DEFAULT NULL,
  `pickup_status` enum('none','pending_pickup','picked_up','returned_to_shop') NOT NULL DEFAULT 'none',
  PRIMARY KEY (`id`),
  UNIQUE KEY `order_id` (`order_id`),
  KEY `customer_id` (`customer_id`),
  KEY `decided_by_admin_id` (`decided_by_admin_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `return_requests`
--

LOCK TABLES `return_requests` WRITE;
/*!40000 ALTER TABLE `return_requests` DISABLE KEYS */;
/*!40000 ALTER TABLE `return_requests` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `review_helpful`
--

DROP TABLE IF EXISTS `review_helpful`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `review_helpful` (
  `review_id` int(10) unsigned NOT NULL,
  `user_id` int(10) unsigned NOT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`review_id`,`user_id`),
  KEY `user_id` (`user_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `review_helpful`
--

LOCK TABLES `review_helpful` WRITE;
/*!40000 ALTER TABLE `review_helpful` DISABLE KEYS */;
/*!40000 ALTER TABLE `review_helpful` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `reviews`
--

DROP TABLE IF EXISTS `reviews`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `reviews` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `order_id` int(10) unsigned DEFAULT NULL,
  `product_id` int(10) unsigned NOT NULL,
  `shop_id` int(10) unsigned NOT NULL,
  `customer_id` int(10) unsigned NOT NULL,
  `rating` tinyint(3) unsigned NOT NULL CHECK (`rating` between 1 and 5),
  `comment` text NOT NULL,
  `is_verified_purchase` tinyint(1) NOT NULL DEFAULT 1,
  `seller_reply` text DEFAULT NULL,
  `seller_replied_at` datetime DEFAULT NULL,
  `is_hidden` tinyint(1) NOT NULL DEFAULT 0,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  `review_photo_url` varchar(255) DEFAULT NULL,
  `is_reported` tinyint(1) NOT NULL DEFAULT 0,
  `review_photos` text DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_order_product_review` (`order_id`,`product_id`),
  KEY `product_id` (`product_id`),
  KEY `shop_id` (`shop_id`),
  KEY `customer_id` (`customer_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `reviews`
--

LOCK TABLES `reviews` WRITE;
/*!40000 ALTER TABLE `reviews` DISABLE KEYS */;
/*!40000 ALTER TABLE `reviews` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `sale_campaigns`
--

DROP TABLE IF EXISTS `sale_campaigns`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `sale_campaigns` (
  `campaign_key` varchar(40) NOT NULL,
  `name` varchar(150) NOT NULL,
  `kind` varchar(10) NOT NULL DEFAULT 'calendar',
  `start_time` datetime DEFAULT NULL,
  `end_time` datetime DEFAULT NULL,
  `is_enabled` tinyint(1) NOT NULL DEFAULT 1,
  `default_percent` decimal(5,2) NOT NULL DEFAULT 10.00,
  `voucher_code` varchar(40) DEFAULT NULL,
  `banner_text` varchar(200) DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  `is_hidden` tinyint(1) NOT NULL DEFAULT 0,
  PRIMARY KEY (`campaign_key`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `sale_campaigns`
--

LOCK TABLES `sale_campaigns` WRITE;
/*!40000 ALTER TABLE `sale_campaigns` DISABLE KEYS */;
INSERT INTO `sale_campaigns` VALUES
('1111','11.11 Shopping Festival','calendar',NULL,NULL,1,20.00,'1111SALE',NULL,'2026-12-12 14:10:14',0),
('1212','12.12 Mega Sale','calendar',NULL,NULL,1,15.00,'1212MEGA',NULL,'2026-12-12 14:10:14',0),
('88','8.8 Flash Carnival','calendar','2026-12-17 19:00:00','2027-08-10 23:59:00',1,10.00,'88FLASH','flashhhhh','2026-12-12 14:10:14',0),
('99','9.9 Super Bazaar','calendar',NULL,NULL,1,12.00,'99SUPER',NULL,'2026-12-12 14:10:14',0),
('azadi','14 August Azadi Sale','calendar',NULL,NULL,1,14.00,'AZADI14',NULL,'2026-12-12 14:10:14',0),
('blackfriday','Black Friday Sale','calendar',NULL,NULL,1,25.00,'BLACKFRIDAY',NULL,'2026-12-15 12:19:26',0),
('eidadha','Eid-ul-Adha Big Savings','calendar',NULL,NULL,1,18.00,'BARIEID',NULL,'2026-12-12 14:10:14',0),
('eidfitr','Eid-ul-Fitr Grand Mela','calendar',NULL,NULL,1,15.00,'EIDMUBARAK',NULL,'2026-12-12 14:10:14',0),
('newyear','New Year Sale','calendar',NULL,NULL,1,10.00,'NEWYEAR',NULL,'2026-12-15 12:19:26',0),
('pakday','Pakistan Day Sale','calendar',NULL,NULL,1,10.00,'PAKDAY23',NULL,'2026-12-15 12:19:26',0),
('ramadan','Ramadan Kareem Sale','calendar',NULL,NULL,1,12.00,'RAMADAN',NULL,'2026-12-15 12:19:26',0);
/*!40000 ALTER TABLE `sale_campaigns` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `sale_category_rules`
--

DROP TABLE IF EXISTS `sale_category_rules`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `sale_category_rules` (
  `campaign_key` varchar(40) NOT NULL,
  `category_id` int(10) unsigned NOT NULL,
  `discount_percent` decimal(5,2) DEFAULT NULL,
  `is_enabled` tinyint(1) NOT NULL DEFAULT 1,
  PRIMARY KEY (`campaign_key`,`category_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `sale_category_rules`
--

LOCK TABLES `sale_category_rules` WRITE;
/*!40000 ALTER TABLE `sale_category_rules` DISABLE KEYS */;
INSERT INTO `sale_category_rules` VALUES
('1212',1,NULL,1),
('1212',2,NULL,1),
('1212',3,NULL,1),
('1212',4,NULL,1),
('1212',5,NULL,1),
('1212',6,NULL,1),
('1212',7,NULL,1),
('1212',8,NULL,1),
('1212',9,NULL,1),
('1212',10,NULL,1),
('88',1,NULL,1),
('88',2,NULL,1),
('88',3,NULL,1),
('88',4,NULL,1),
('88',5,NULL,1),
('88',6,NULL,1),
('88',7,NULL,1),
('88',8,NULL,1),
('88',9,NULL,1),
('88',10,NULL,1);
/*!40000 ALTER TABLE `sale_category_rules` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `saved_payment_methods`
--

DROP TABLE IF EXISTS `saved_payment_methods`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `saved_payment_methods` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `customer_id` int(10) unsigned NOT NULL,
  `method_type` enum('card','mobile_wallet') NOT NULL,
  `gateway_token` varchar(100) NOT NULL,
  `display_label` varchar(100) NOT NULL,
  `expiry_info` varchar(20) DEFAULT NULL,
  `is_default` tinyint(1) NOT NULL DEFAULT 0,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `customer_id` (`customer_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `saved_payment_methods`
--

LOCK TABLES `saved_payment_methods` WRITE;
/*!40000 ALTER TABLE `saved_payment_methods` DISABLE KEYS */;
/*!40000 ALTER TABLE `saved_payment_methods` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `seller_payouts`
--

DROP TABLE IF EXISTS `seller_payouts`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `seller_payouts` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `seller_id` int(10) unsigned NOT NULL,
  `shop_id` int(10) unsigned NOT NULL,
  `period_start` date NOT NULL,
  `period_end` date NOT NULL,
  `gross_sales` decimal(10,2) NOT NULL,
  `commission_deducted` decimal(10,2) NOT NULL,
  `refunds_deducted` decimal(10,2) NOT NULL DEFAULT 0.00,
  `held_cod_cash` decimal(10,2) NOT NULL DEFAULT 0.00,
  `net_payout_amount` decimal(10,2) NOT NULL,
  `bank_name` varchar(100) DEFAULT NULL,
  `account_number` varchar(100) DEFAULT NULL,
  `bank_transfer_ref` varchar(100) DEFAULT NULL,
  `status` enum('draft','pending_approval','approved','paid','rejected') NOT NULL DEFAULT 'pending_approval',
  `approved_by_admin_id` int(10) unsigned DEFAULT NULL,
  `paid_at` datetime DEFAULT NULL,
  `statement_notes` varchar(255) DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `seller_id` (`seller_id`),
  KEY `approved_by_admin_id` (`approved_by_admin_id`),
  KEY `idx_payout_shop` (`shop_id`,`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `seller_payouts`
--

LOCK TABLES `seller_payouts` WRITE;
/*!40000 ALTER TABLE `seller_payouts` DISABLE KEYS */;
/*!40000 ALTER TABLE `seller_payouts` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `shops`
--

DROP TABLE IF EXISTS `shops`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `shops` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `seller_id` int(10) unsigned NOT NULL,
  `name` varchar(150) NOT NULL,
  `slug` varchar(160) NOT NULL,
  `description` text DEFAULT NULL,
  `address` varchar(255) NOT NULL,
  `phone` varchar(20) NOT NULL,
  `logo_url` varchar(255) DEFAULT '/images/shop-default.png',
  `banner_url` varchar(255) DEFAULT NULL,
  `approval_status` enum('pending','approved','rejected') NOT NULL DEFAULT 'pending',
  `rejection_reason` varchar(255) DEFAULT NULL,
  `avg_rating` decimal(3,2) NOT NULL DEFAULT 0.00,
  `total_reviews` int(10) unsigned NOT NULL DEFAULT 0,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  `updated_at` datetime NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `seller_id` (`seller_id`),
  UNIQUE KEY `slug` (`slug`),
  KEY `idx_shop_status` (`approval_status`)
) ENGINE=InnoDB AUTO_INCREMENT=11 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `shops`
--

LOCK TABLES `shops` WRITE;
/*!40000 ALTER TABLE `shops` DISABLE KEYS */;
INSERT INTO `shops` VALUES
(1,2,'Chakwal Asli Rewri Pehlwan House','pehlwan-rewri','Famous traditional Chakwal Rewri made with pure desi ghee and sesame seeds since 1968.','Shop #12, Pehlwan Chowk, Talagang Road, Chakwal','03015551122','/images/shop-default.png',NULL,'approved',NULL,5.00,1,'2026-12-12 07:11:55','2026-12-12 07:11:55'),
(2,3,'Al-Madina Mobile & Accessories','al-madina-mobiles','Quality smartphone chargers, fast cables, power banks and protective covers.','Bhaun Chowk Plaza, Shop 4, Chakwal','03026663344','/images/shop-default.png',NULL,'approved',NULL,0.00,0,'2026-12-12 07:11:55','2026-12-12 07:11:55'),
(3,4,'Dhani Organic Farms & Dairy','dhani-organic-farms','Pure Chakwal organic butter, wild berry honey and homemade farm pickles.','Dhani Farms Outlet, Rawalpindi Road, Chakwal','03037774455','/images/shop-default.png',NULL,'approved',NULL,0.00,0,'2026-12-12 07:11:55','2026-12-12 07:11:55'),
(4,5,'Malik Traditional Khussa & Cloth','malik-cloth-house','Handcrafted leather khussa shoes and unstitched seasonal fabrics.','Chappar Bazaar, Chakwal','03048885566','/images/shop-default.png',NULL,'pending',NULL,0.00,0,'2026-12-12 07:11:55','2026-12-12 07:11:55'),
(5,10,'Chakwal Auto Spares & Bike Zone','chakwal-auto-spares','Genuine motorcycle parts, LED headlights, lubricants, and riding accessories on Talagang Road.','Shop #4, Auto Market, Main Talagang Road, Chakwal','03051112233','/images/shop-default.png',NULL,'approved',NULL,4.90,14,'2026-12-12 07:11:55','2026-12-12 07:11:55'),
(6,11,'Gulberg Home Decor & Essentials','gulberg-home-decor','Modern room decor, luxury wall clocks, fairy lighting, cookware, and kitchen organizers.','Shop #18, Bhaun Chowk Shopping Complex, Chakwal','03062223344','/images/shop-default.png',NULL,'approved',NULL,4.85,19,'2026-12-12 07:11:55','2026-12-12 07:11:55'),
(7,12,'Al-Razi Cosmetics & Beauty Glam','al-razi-cosmetics','100% original cosmetics, beauty palettes, velvet lipsticks, organic face washes, and serums.','Shop #22, Ladies Market Section, Chappar Bazaar, Chakwal','03073334455','/images/shop-default.png',NULL,'approved',NULL,5.00,26,'2026-12-12 07:11:55','2026-12-12 07:11:55'),
(8,13,'Little Angels Baby & Mother Care','little-angels-baby-care','Certified BPA-free baby feeder bottles, gentle wipes, silicone teethers, and infant essentials.','DHQ Hospital Road, Near City Care Clinic, Chakwal','03084445566','/images/shop-default.png',NULL,'approved',NULL,4.95,21,'2026-12-12 07:11:55','2026-12-12 07:11:55'),
(9,14,'Chakwal Fashion & Footwear House','chakwal-fashion-footwear','Handmade khussa, peshawari chappal, unstitched fabrics, shawls and ready-to-wear for the whole family.','Shop #9, Chappar Bazaar, Chakwal','03091112233','/images/shop-default.png',NULL,'approved',NULL,4.70,17,'2026-12-12 07:11:55','2026-12-12 07:11:55'),
(10,15,'Chakwal Hardware & Tools Mart','chakwal-hardware-tools-mart','Hand tools, power tools, paints, locks, lighting and electrical supplies for homes and workshops.','Shop #31, Talagang Road Hardware Market, Chakwal','03092223344','/images/shop-default.png',NULL,'approved',NULL,4.60,12,'2026-12-12 07:11:55','2026-12-12 07:11:55');
/*!40000 ALTER TABLE `shops` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `stock_alerts`
--

DROP TABLE IF EXISTS `stock_alerts`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `stock_alerts` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `customer_id` int(10) unsigned NOT NULL,
  `product_id` int(10) unsigned NOT NULL,
  `alert_type` enum('back_in_stock','price_drop') NOT NULL DEFAULT 'back_in_stock',
  `target_price` decimal(10,2) DEFAULT NULL,
  `is_notified` tinyint(1) NOT NULL DEFAULT 0,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  `notified_at` datetime DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `customer_id` (`customer_id`),
  KEY `idx_alert_product` (`product_id`,`is_notified`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `stock_alerts`
--

LOCK TABLES `stock_alerts` WRITE;
/*!40000 ALTER TABLE `stock_alerts` DISABLE KEYS */;
/*!40000 ALTER TABLE `stock_alerts` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `system_settings`
--

DROP TABLE IF EXISTS `system_settings`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `system_settings` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `setting_key` varchar(60) NOT NULL,
  `setting_value` varchar(255) NOT NULL,
  `description` varchar(255) DEFAULT NULL,
  `updated_at` datetime NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `setting_key` (`setting_key`)
) ENGINE=InnoDB AUTO_INCREMENT=15 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `system_settings`
--

LOCK TABLES `system_settings` WRITE;
/*!40000 ALTER TABLE `system_settings` DISABLE KEYS */;
INSERT INTO `system_settings` VALUES
(1,'base_delivery_fee','150.00','Flat base delivery fee added to checkout total (PKR)','2026-12-12 07:11:55'),
(2,'cod_order_limit','25000.00','Maximum allowed cart total for Cash on Delivery (PKR)','2026-12-12 07:11:55'),
(3,'session_idle_timeout_minutes','30','Session inactivity auto-logout threshold in minutes','2026-12-12 07:11:55'),
(4,'max_failed_login_attempts','5','Failed login attempts before account lock','2026-12-12 07:11:55'),
(5,'account_lockout_minutes','15','Duration of account lock in minutes','2026-12-12 07:11:55'),
(6,'default_commission_rate','5.00','Platform commission percentage (Phase 2)','2026-12-12 07:11:55'),
(7,'enable_cod','1','Admin switch for Cash on Delivery (1=On, 0=Off)','2026-12-12 07:11:55'),
(8,'enable_card','1','Admin switch for Debit/Credit Cards via hosted page','2026-12-12 07:11:55'),
(9,'enable_wallet','1','Admin switch for Mobile Wallets (JazzCash/Easypaisa)','2026-12-12 07:11:55'),
(10,'enable_bank_qr','1','Admin switch for Bank Transfer & Raast QR','2026-12-12 07:11:55'),
(11,'enable_store_wallet','1','Admin switch for Store Wallet option','2026-12-12 07:11:55'),
(12,'online_payment_expiry_minutes','30','Auto-cancellation window for unpaid online orders (BR-14)','2026-12-12 07:11:55'),
(13,'seller_payout_return_hold_days','3','Hold duration before earnings become payable (BR-18)','2026-12-12 07:11:55'),
(14,'gateway_secret_key','uoc_marketplace_hmac_secret_2026_chakwal','Secret key for HMAC-SHA256 signatures','2026-12-12 07:11:55');
/*!40000 ALTER TABLE `system_settings` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `user_privacy_consents`
--

DROP TABLE IF EXISTS `user_privacy_consents`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `user_privacy_consents` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `user_id` int(10) unsigned NOT NULL,
  `consent_type` varchar(50) NOT NULL,
  `granted` tinyint(1) NOT NULL DEFAULT 1,
  `ip_address` varchar(45) DEFAULT NULL,
  `updated_at` datetime NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `idx_consent_user` (`user_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `user_privacy_consents`
--

LOCK TABLES `user_privacy_consents` WRITE;
/*!40000 ALTER TABLE `user_privacy_consents` DISABLE KEYS */;
/*!40000 ALTER TABLE `user_privacy_consents` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `users`
--

DROP TABLE IF EXISTS `users`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `users` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `name` varchar(100) NOT NULL,
  `email` varchar(150) NOT NULL,
  `phone` varchar(20) NOT NULL,
  `password_hash` varchar(255) NOT NULL,
  `role` enum('customer','seller','rider','admin') NOT NULL,
  `status` enum('active','blocked','pending') NOT NULL DEFAULT 'active',
  `failed_attempts` tinyint(3) unsigned NOT NULL DEFAULT 0,
  `failed_cod_count` int(10) unsigned NOT NULL DEFAULT 0,
  `is_high_risk` tinyint(1) NOT NULL DEFAULT 0,
  `lock_until` datetime DEFAULT NULL,
  `last_activity` datetime DEFAULT NULL,
  `language` enum('en','ur') NOT NULL DEFAULT 'en',
  `consent_date` datetime NOT NULL DEFAULT current_timestamp(),
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  `updated_at` datetime NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  `two_factor_secret` varchar(100) DEFAULT NULL,
  `two_factor_enabled` tinyint(1) NOT NULL DEFAULT 0,
  `google_id` varchar(100) DEFAULT NULL,
  `notification_prefs` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`notification_prefs`)),
  PRIMARY KEY (`id`),
  UNIQUE KEY `email` (`email`),
  UNIQUE KEY `phone` (`phone`),
  KEY `idx_user_role_status` (`role`,`status`),
  KEY `idx_user_email` (`email`)
) ENGINE=InnoDB AUTO_INCREMENT=16 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `users`
--

LOCK TABLES `users` WRITE;
/*!40000 ALTER TABLE `users` DISABLE KEYS */;
INSERT INTO `users` VALUES
(1,'Mr. Bilal Umar (Admin)','admin@uocmarketplace.pk','03001112233','$2b$10$i9O3.cG0r0UHQMgmHiG24uRshXQEkzhuvDoitx98i2grYCcAyjufG','admin','active',0,0,0,NULL,NULL,'en','2026-12-12 07:11:55','2026-12-12 07:11:55','2026-12-12 07:11:55',NULL,0,NULL,NULL),
(2,'Haji Muhammad Pehlwan','pehlwan@uocmarketplace.pk','03015551122','$2b$10$i9O3.cG0r0UHQMgmHiG24uRshXQEkzhuvDoitx98i2grYCcAyjufG','seller','active',0,0,0,NULL,NULL,'en','2026-12-12 07:11:55','2026-12-12 07:11:55','2026-12-12 07:11:55',NULL,0,NULL,NULL),
(3,'Tariq Mehmood','almadina@uocmarketplace.pk','03026663344','$2b$10$i9O3.cG0r0UHQMgmHiG24uRshXQEkzhuvDoitx98i2grYCcAyjufG','seller','active',0,0,0,NULL,NULL,'en','2026-12-12 07:11:55','2026-12-12 07:11:55','2026-12-12 07:11:55',NULL,0,NULL,NULL),
(4,'Chaudhry Arshad','dhani@uocmarketplace.pk','03037774455','$2b$10$i9O3.cG0r0UHQMgmHiG24uRshXQEkzhuvDoitx98i2grYCcAyjufG','seller','active',0,0,0,NULL,NULL,'en','2026-12-12 07:11:55','2026-12-12 07:11:55','2026-12-12 07:11:55',NULL,0,NULL,NULL),
(5,'Kamran Malik','kamran@uocmarketplace.pk','03048885566','$2b$10$i9O3.cG0r0UHQMgmHiG24uRshXQEkzhuvDoitx98i2grYCcAyjufG','seller','active',0,0,0,NULL,NULL,'en','2026-12-12 07:11:55','2026-12-12 07:11:55','2026-12-12 07:11:55',NULL,0,NULL,NULL),
(8,'Ali Ahmed (Customer 1)','customer1@uocmarketplace.pk','0300-1112233','$2b$10$i9O3.cG0r0UHQMgmHiG24uRshXQEkzhuvDoitx98i2grYCcAyjufG','customer','active',0,0,0,NULL,NULL,'en','2026-12-12 07:11:55','2026-12-12 07:11:55','2026-12-12 07:11:55',NULL,0,NULL,NULL),
(9,'Ayesha Bibi (Customer 2)','customer2@uocmarketplace.pk','03225556677','$2b$10$i9O3.cG0r0UHQMgmHiG24uRshXQEkzhuvDoitx98i2grYCcAyjufG','customer','active',0,0,0,NULL,NULL,'en','2026-12-12 07:11:55','2026-12-12 07:11:55','2026-12-12 07:11:55',NULL,0,NULL,NULL),
(10,'Bilal Asghar (Chakwal Auto Spares)','bilal.bike@cartaura.pk','03051112233','$2b$10$i9O3.cG0r0UHQMgmHiG24uRshXQEkzhuvDoitx98i2grYCcAyjufG','seller','active',0,0,0,NULL,NULL,'en','2026-12-12 07:11:55','2026-12-12 07:11:55','2026-12-12 07:11:55',NULL,0,NULL,NULL),
(11,'Mian Naveed (Gulberg Home Decor)','naveed.decor@cartaura.pk','03062223344','$2b$10$i9O3.cG0r0UHQMgmHiG24uRshXQEkzhuvDoitx98i2grYCcAyjufG','seller','active',0,0,0,NULL,NULL,'en','2026-12-12 07:11:55','2026-12-12 07:11:55','2026-12-12 07:11:55',NULL,0,NULL,NULL),
(12,'Dr. Faiza Razi (Al-Razi Glam)','faiza.glam@cartaura.pk','03073334455','$2b$10$i9O3.cG0r0UHQMgmHiG24uRshXQEkzhuvDoitx98i2grYCcAyjufG','seller','active',0,0,0,NULL,NULL,'en','2026-12-12 07:11:55','2026-12-12 07:11:55','2026-12-12 07:11:55',NULL,0,NULL,NULL),
(13,'Saima Yasmin (Little Angels Baby)','saima.baby@cartaura.pk','03084445566','$2b$10$i9O3.cG0r0UHQMgmHiG24uRshXQEkzhuvDoitx98i2grYCcAyjufG','seller','active',0,0,0,NULL,NULL,'en','2026-12-12 07:11:55','2026-12-12 07:11:55','2026-12-12 07:11:55',NULL,0,NULL,NULL),
(14,'Sana Iqbal (Chakwal Fashion & Footwear)','sana.fashion@uocmarketplace.pk','03091112233','$2b$10$i9O3.cG0r0UHQMgmHiG24uRshXQEkzhuvDoitx98i2grYCcAyjufG','seller','active',0,0,0,NULL,NULL,'en','2026-12-12 07:11:55','2026-12-12 07:11:55','2026-12-12 07:11:55',NULL,0,NULL,NULL),
(15,'Rana Ejaz (Chakwal Hardware Mart)','rana.hardware@uocmarketplace.pk','03092223344','$2b$10$i9O3.cG0r0UHQMgmHiG24uRshXQEkzhuvDoitx98i2grYCcAyjufG','seller','active',0,0,0,NULL,NULL,'en','2026-12-12 07:11:55','2026-12-12 07:11:55','2026-12-12 07:11:55',NULL,0,NULL,NULL);
/*!40000 ALTER TABLE `users` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `wallet_transactions`
--

DROP TABLE IF EXISTS `wallet_transactions`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `wallet_transactions` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `wallet_id` int(10) unsigned NOT NULL,
  `user_id` int(10) unsigned NOT NULL,
  `type` enum('top_up','order_payment','order_refund','admin_adjustment') NOT NULL,
  `amount` decimal(10,2) NOT NULL,
  `balance_after` decimal(10,2) NOT NULL,
  `reference_id` varchar(100) DEFAULT NULL,
  `description` varchar(255) NOT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `wallet_id` (`wallet_id`),
  KEY `idx_wallet_user` (`user_id`,`created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `wallet_transactions`
--

LOCK TABLES `wallet_transactions` WRITE;
/*!40000 ALTER TABLE `wallet_transactions` DISABLE KEYS */;
/*!40000 ALTER TABLE `wallet_transactions` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `wallets`
--

DROP TABLE IF EXISTS `wallets`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `wallets` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `user_id` int(10) unsigned NOT NULL,
  `balance` decimal(10,2) NOT NULL DEFAULT 0.00,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  `updated_at` datetime NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `user_id` (`user_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `wallets`
--

LOCK TABLES `wallets` WRITE;
/*!40000 ALTER TABLE `wallets` DISABLE KEYS */;
/*!40000 ALTER TABLE `wallets` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `wishlists`
--

DROP TABLE IF EXISTS `wishlists`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `wishlists` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `customer_id` int(10) unsigned NOT NULL,
  `product_id` int(10) unsigned NOT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_wishlist` (`customer_id`,`product_id`),
  KEY `product_id` (`product_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `wishlists`
--

LOCK TABLES `wishlists` WRITE;
/*!40000 ALTER TABLE `wishlists` DISABLE KEYS */;
/*!40000 ALTER TABLE `wishlists` ENABLE KEYS */;
UNLOCK TABLES;
/*!40103 SET TIME_ZONE=@OLD_TIME_ZONE */;

/*!40101 SET SQL_MODE=@OLD_SQL_MODE */;
/*!40014 SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS */;
/*!40014 SET UNIQUE_CHECKS=@OLD_UNIQUE_CHECKS */;
/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
/*!40111 SET SQL_NOTES=@OLD_SQL_NOTES */;

-- Dump completed on 2026-12-25  3:33:17
