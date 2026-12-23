/**
 * Payment Gateway Sandbox Routes (FR-44, FR-45, NFR-15)
 * Simulates external hosted gateway interface (Cards, Wallets, 3DS OTP)
 */

const express = require('express');
const router = express.Router();
const PaymentController = require('../controllers/PaymentController');

router.get('/gateway/hosted-checkout', PaymentController.renderHostedCheckout);
router.post('/gateway/process', PaymentController.handleGatewayProcess);
router.post('/gateway/3d-secure-verify', PaymentController.handle3DSecureVerify);

module.exports = router;
