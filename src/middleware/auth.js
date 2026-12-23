/**
 * Authentication & Idle Timeout Middleware
 * Enforces FR-1, FR-28, FR-39 (30-min idle timeout)
 */

const { LIMITS } = require('../../config/constants');
const { query } = require('../../config/database');

const IDLE_TIMEOUT_MS = (parseInt(process.env.SESSION_IDLE_TIMEOUT_MINUTES || '30', 10)) * 60 * 1000;

async function checkAuth(req, res, next) {
  // Always expose session user to templates
  res.locals.currentUser = req.session.user || null;
  res.locals.currentRole = req.session.user ? req.session.user.role : null;
  res.locals.path = req.path;

  // If user is logged in, check idle timeout (FR-39)
  if (req.session.user) {
    const now = Date.now();
    const lastActivity = req.session.lastActivity || now;

    if (now - lastActivity > IDLE_TIMEOUT_MS) {
      const timedOutUser = req.session.user;
      req.session.destroy(err => {
        if (err) console.error('Error destroying timed out session:', err);
        if (req.xhr || req.headers.accept?.includes('json') || req.path.startsWith('/api/')) {
          return res.status(401).json({ success: false, error: 'Session expired due to 30 minutes of inactivity.' });
        }
        return res.redirect('/auth/login?expired=1');
      });
      return;
    }

    // Refresh last activity
    req.session.lastActivity = now;

    // Check if account status has changed to blocked (BR-6)
    try {
      const users = await query('SELECT status FROM users WHERE id = ?', [req.session.user.id]);
      if (users.length && users[0].status === 'blocked') {
        req.session.destroy(() => {
          if (req.xhr || req.path.startsWith('/api/')) {
            return res.status(403).json({ success: false, error: 'Your account has been suspended by an administrator.' });
          }
          return res.redirect('/auth/login?blocked=1');
        });
        return;
      }
    } catch (e) {
      console.error('Error verifying user status:', e);
    }
  }

  next();
}

function requireAuth(req, res, next) {
  if (!req.session.user) {
    if (req.xhr || req.path.startsWith('/api/')) {
      return res.status(401).json({ success: false, error: 'Authentication required. Please log in.' });
    }
    return res.redirect(`/auth/login?redirect=${encodeURIComponent(req.originalUrl)}`);
  }
  next();
}

module.exports = {
  checkAuth,
  requireAuth
};
