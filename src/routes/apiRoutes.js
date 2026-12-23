/**
 * REST API Routes (FR-76)
 */

const express = require('express');
const router = express.Router();
const ApiController = require('../controllers/ApiController');
const PaymentController = require('../controllers/PaymentController');

router.get('/catalog', ApiController.getCatalog);
router.get('/categories', ApiController.getCategories);
router.get('/products/:id', ApiController.getProductDetails);
router.get('/orders/:orderNumber/status', ApiController.getOrderStatus);

// Search Suggestions (FR-59)
router.get('/search/suggest', ApiController.searchSuggestions);
router.get('/search/suggestions', ApiController.searchSuggestions);

// Coupons & Loyalty APIs (FR-56, FR-62, BR-19, BR-22)
router.post('/coupons/apply', ApiController.applyCoupon);
router.post('/loyalty/calculate', ApiController.calculateLoyalty);

// Payment Gateway Webhook / IPN (FR-46, NFR-15, NFR-16)
router.post('/payments/webhook', PaymentController.handleWebhook);

module.exports = router;
