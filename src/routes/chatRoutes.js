/**
 * Buyer-Seller Chat & Dispute Resolution Routes (FR-63, FR-64, BR-23)
 */

const express = require('express');
const router = express.Router();
const ChatController = require('../controllers/ChatController');
const { requireAuth } = require('../middleware/auth');

// Guests get a friendly "sign in to chat" page instead of being bounced to the login chooser
router.get('/', (req, res, next) => {
  if (req.session.user) return next();
  res.render('chat/guest', { title: 'Help & Chat' });
});

router.use(requireAuth);

router.get('/', ChatController.renderInbox);
router.get('/order/:orderId', ChatController.renderOrderChat);
router.get('/shop/:shopId', ChatController.renderShopChat);
router.get('/conversation/:userId', ChatController.renderConversation);
router.post('/send', ChatController.handleSendMessage);

module.exports = router;