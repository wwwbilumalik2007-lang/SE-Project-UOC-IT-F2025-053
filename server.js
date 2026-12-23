/**
 * Shopping Wopping - Online Marketplace
 * Main Express Application Server Entrypoint
 */

require('dotenv').config();
const path = require('path');
const express = require('express');
const sessionConfig = require('./config/session');
const { checkAuth } = require('./src/middleware/auth');
const errorHandler = require('./src/middleware/errorHandler');

// Route imports
const authRoutes = require('./src/routes/authRoutes');
const customerRoutes = require('./src/routes/customerRoutes');
const sellerRoutes = require('./src/routes/sellerRoutes');
const adminRoutes = require('./src/routes/adminRoutes');
const paymentRoutes = require('./src/routes/paymentRoutes');
const chatRoutes = require('./src/routes/chatRoutes');
const apiRoutes = require('./src/routes/apiRoutes');
const notificationRoutes = require('./src/routes/notificationRoutes');
const NotificationModel = require('./src/models/NotificationModel');
const PaymentExpiryWorker = require('./src/services/PaymentExpiryWorker');
const SalesService = require('./src/services/SalesService');

const app = express();
const PORT = process.env.PORT || 3000;

// View engine setup (EJS)
app.set('views', path.join(__dirname, 'src/views'));
app.set('view engine', 'ejs');

// Body parsing middleware
app.use(express.urlencoded({ extended: true }));
app.use(express.json());

// Static assets (CSS, JS, images, uploads)
app.use(express.static(path.join(__dirname, 'public')));
app.use('/uploads', express.static(path.join(__dirname, 'public/uploads')));

// Session middleware
app.use(sessionConfig);

// Authentication & idle timeout tracking middleware (FR-39)
app.use(checkAuth);

// Admin pages use the same Enterprise theme as the rest of the site (no separate admin look)
app.use((req, res, next) => {
  res.locals.acceptedCards = require('./config/constants').ACCEPTED_CARDS;
  res.locals.isAdminArea = false;
  next();
});

// Unread notification count for the bell icon in the header
app.use(async (req, res, next) => {
  res.locals.unreadNotifications = 0;
  if (req.session && req.session.user) {
    try {
      res.locals.unreadNotifications = await NotificationModel.getUnreadCount(req.session.user.id);
    } catch (err) {
      console.warn('Could not load unread notification count:', err.message);
    }
  }
  next();
});

// Lamp welcome screen: shown every time the site is opened from outside (typed address,
// shared link, bookmark, new tab). Clicks between our own pages do not show it again.
app.use((req, res, next) => {
  let fromThisSite = false;
  try {
    fromThisSite = new URL(req.get('Referer')).host === req.get('host');
  } catch (e) { /* no referrer: the link was opened directly */ }
  res.locals.showLamp = req.method === 'GET' && !fromThisSite && !req.path.startsWith('/gateway');
  next();
});

// Item count for the cart badge on the floating bar
app.use(async (req, res, next) => {
  res.locals.cartCount = 0;
  if (req.session && req.session.user && req.session.user.role === 'customer') {
    try {
      const CartModel = require('./src/models/CartModel');
      res.locals.cartCount = await CartModel.getCount(req.session.user.id);
    } catch (err) {
      console.warn('Could not load cart count:', err.message);
    }
  }
  next();
});

// Category list for the header search dropdown / "Shop" menu (cached 60s, never blocks a page)
let _navCatCache = { at: 0, rows: [] };
app.use(async (req, res, next) => {
  res.locals.navCategories = _navCatCache.rows;
  if (Date.now() - _navCatCache.at > 60000) {
    try {
      const CategoryModelNav = require('./src/models/CategoryModel');
      const rows = await CategoryModelNav.getAll(true);
      _navCatCache = { at: Date.now(), rows: rows.map(c => ({ id: c.id, name: c.name, slug: c.slug })) };
      res.locals.navCategories = _navCatCache.rows;
    } catch (err) {
      _navCatCache.at = Date.now() - 50000; // retry in ~10s
    }
  }
  next();
});

// Bilingual i18n & RTL middleware (FR-75, NFR-21)
const i18nMiddleware = require('./src/middleware/i18n');
app.use(i18nMiddleware);

// Language switcher routes (FR-75)
app.get('/language/:lang', async (req, res) => {
  const lang = req.params.lang;
  if (['en', 'ur'].includes(lang)) {
    req.session.lang = lang;
    if (req.session && req.session.user && req.session.user.id) {
      try {
        const { query } = require('./config/database');
        await query('UPDATE users SET language = ? WHERE id = ?', [lang, req.session.user.id]);
        req.session.user.language = lang;
      } catch (err) {
        console.error('Failed to persist user language:', err.message);
      }
    }
  }
  const referer = req.get('Referer') || '/';
  res.redirect(referer);
});

app.post('/language/change', async (req, res) => {
  const lang = req.body && req.body.lang;
  if (['en', 'ur'].includes(lang)) {
    req.session.lang = lang;
    if (req.session && req.session.user && req.session.user.id) {
      try {
        const { query } = require('./config/database');
        await query('UPDATE users SET language = ? WHERE id = ?', [lang, req.session.user.id]);
        req.session.user.language = lang;
      } catch (err) {
        console.error('Failed to persist user language:', err.message);
      }
    }
  }
  const target = (req.body && req.body.redirectUrl && req.body.redirectUrl.startsWith('/')) 
    ? req.body.redirectUrl 
    : (req.get('Referer') || '/');
  res.redirect(target);
});

// Mount application routes
app.use('/api/v1', apiRoutes);
app.use('/auth', authRoutes);
app.use('/chat', chatRoutes);
app.use('/', notificationRoutes);
app.use('/', customerRoutes);
app.use('/', sellerRoutes);
app.use('/', adminRoutes);
app.use('/', paymentRoutes);

// Catch 404
app.use((req, res) => {
  res.status(404).render('partials/error-page', {
    title: 'Page Not Found',
    statusCode: 404,
    message: 'The page or resource you requested could not be found on the marketplace.',
    currentUser: req.session ? req.session.user : null
  });
});

// Centralized error handler
app.use(errorHandler);

// Start server
if (process.env.NODE_ENV !== 'test') {
  app.listen(PORT, () => {
    console.log(`\n========================================================`);
    console.log(`🛍️  Shopping Wopping is Running!`);
    console.log(`📡 URL:       http://localhost:${PORT}`);
    console.log(`💾 DB Host:   ${process.env.DB_HOST}:${process.env.DB_PORT} (DB: ${process.env.DB_NAME})`);
    console.log(`⏱️  Worker:    30-Min Unpaid Order Auto-Expiry Worker Active`);
    console.log(`========================================================\n`);

    // Start 30-min unpaid online order auto-expiry worker (FR-47, BR-14)
    PaymentExpiryWorker.startScheduler(60000);

    // Admin-controlled sales: create tables, apply live sale prices, re-check every minute
    SalesService.startScheduler(60000);
  });
}

module.exports = app;
