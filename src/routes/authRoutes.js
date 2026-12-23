/**
 * Auth Routes
 */

const express = require('express');
const router = express.Router();

// Make the inline-icon helper available to every auth view
router.use((req, res, next) => { res.locals.afIcon = require('../utils/authIcons').svg; next(); });
const AuthController = require('../controllers/AuthController');

router.get('/choose', AuthController.renderChooseRole);
router.get('/login', AuthController.renderLogin);
router.post('/login', AuthController.handleLogin);

router.get('/register', AuthController.renderRegister);
router.post('/register', AuthController.handleRegister);

router.get('/logout', AuthController.logout);
router.post('/logout', AuthController.logout);

router.get('/forgot-password', AuthController.renderForgotPassword);
router.post('/forgot-password', AuthController.handleForgotPassword);

router.get('/reset-password', AuthController.renderResetPassword);
router.post('/reset-password', AuthController.handleResetPassword);

// Two-Factor Authentication (FR-77)
router.get('/2fa/setup', AuthController.render2faSetup);
router.post('/2fa/enable', AuthController.handleEnable2fa);
router.post('/2fa/disable', AuthController.handleDisable2fa);
router.get('/2fa/verify', AuthController.render2faVerify);
router.post('/2fa/verify', AuthController.handle2faVerify);

// Google OAuth 2.0 (FR-77)
router.get('/google', AuthController.handleGoogleLogin);
router.post('/google/callback', AuthController.handleGoogleCallback);

module.exports = router;
