/**
 * Notification Routes
 * Bell icon page for every logged-in role (customer, seller, admin)
 */

const express = require('express');
const router = express.Router();
const NotificationController = require('../controllers/NotificationController');
const { requireAuth } = require('../middleware/auth');

router.get('/notifications', requireAuth, NotificationController.renderList);
router.post('/notifications/read-all', requireAuth, NotificationController.markAllRead);
router.post('/notifications/:id/read', requireAuth, NotificationController.markRead);

module.exports = router;
