/**
 * Notification Controller
 * Lists a user's notifications and marks them as read.
 */

const NotificationModel = require('../models/NotificationModel');

class NotificationController {
  static async renderList(req, res) {
    try {
      const notifications = await NotificationModel.getUserNotifications(req.session.user.id, 50);
      res.render('notifications/index', {
        title: 'Notifications',
        notifications
      });
    } catch (err) {
      console.error('Notifications error:', err);
      res.redirect('/');
    }
  }

  /** Mark one notification read, then open the page it points to */
  static async markRead(req, res) {
    try {
      const userId = req.session.user.id;
      const n = await NotificationModel.findForUser(req.params.id, userId);
      if (!n) return res.redirect('/notifications');

      await NotificationModel.markAsRead(n.id, userId);
      const link = n.link_url;
      const safe = link && link.startsWith('/') && !link.startsWith('//');
      res.redirect(safe ? link : '/notifications');
    } catch (err) {
      console.error('Mark notification read error:', err);
      res.redirect('/notifications');
    }
  }

  static async markAllRead(req, res) {
    try {
      await NotificationModel.markAllAsRead(req.session.user.id);
    } catch (err) {
      console.error('Mark all notifications read error:', err);
    }
    res.redirect('/notifications');
  }
}

module.exports = NotificationController;
