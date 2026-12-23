/**
 * Customer & Public Catalog Routes
 */

const express = require('express');
const router = express.Router();
const path = require('path');
const multer = require('multer');
const CustomerController = require('../controllers/CustomerController');
const WalletController = require('../controllers/WalletController');
const PaymentController = require('../controllers/PaymentController');
const { requireAuth } = require('../middleware/auth');
const { isCustomer } = require('../middleware/rbac');

const reviewStorage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, path.join(__dirname, '../../public/uploads')),
  filename: (req, file, cb) => cb(null, `review-${Date.now()}-${file.originalname.replace(/[^a-zA-Z0-9.]/g, '_')}`)
});
const uploadReview = multer({ storage: reviewStorage, limits: { fileSize: 5 * 1024 * 1024 } });
// Review photos: images only, up to 3 files of 5 MB
const uploadReviewPhotos = multer({
  storage: reviewStorage,
  limits: { fileSize: 5 * 1024 * 1024, files: 3 },
  fileFilter: (req, file, cb) => cb(null, /^image\//.test(file.mimetype))
});

// Public catalog browsing
router.get('/', (req, res) => res.redirect('/catalog'));
router.get('/catalog', CustomerController.renderCatalog);
router.get('/faqs', async (req, res) => {
  const { LIMITS, ACCEPTED_CARDS } = require('../../config/constants');
  // Sales are run by the admin, so list what is live or coming up straight from the Sales Manager
  let saleList = [];
  try {
    const SalesService = require('../services/SalesService');
    const now = new Date();
    saleList = (await SalesService.getCampaigns(now))
      .filter(c => c.is_enabled && c.included_count > 0 && c.end >= now)
      .sort((a, b) => (a.state === 'live' ? 0 : 1) - (b.state === 'live' ? 0 : 1) || a.start - b.start)
      .slice(0, 6)
      .map(c => ({ name: c.name, state: c.state, percent: c.default_percent, voucher: c.voucher_code, start: c.start, end: c.end }));
  } catch (err) {
    console.error('FAQ sales list:', err.message);
  }
  res.render('customer/faqs', {
    title: 'FAQs',
    saleList,
    returnDays: LIMITS.RETURN_WINDOW_DAYS,
    payWindow: LIMITS.DEFAULT_ONLINE_EXPIRY_MINUTES,
    codLimit: Number(process.env.COD_ORDER_LIMIT) || LIMITS.DEFAULT_COD_LIMIT,
    baseFee: Number(process.env.BASE_DELIVERY_FEE) || LIMITS.DEFAULT_BASE_DELIVERY_FEE,
    cards: ACCEPTED_CARDS.map(c => c.label).join(', ')
  });
});
router.get('/products/:id', CustomerController.renderProduct);

// Cart
router.get('/cart', requireAuth, isCustomer, CustomerController.renderCart);
router.post('/cart/add', requireAuth, isCustomer, CustomerController.addToCart);
router.post('/cart/update', requireAuth, isCustomer, CustomerController.updateCartItem);
router.post('/cart/remove/:itemId', requireAuth, isCustomer, CustomerController.removeCartItem);

// Checkout & Orders
router.get('/checkout', requireAuth, isCustomer, CustomerController.renderCheckout);
router.post('/checkout', requireAuth, isCustomer, CustomerController.handlePlaceOrder);
router.get('/customer/orders', requireAuth, isCustomer, CustomerController.renderOrders);
router.get('/customer/orders/:id', requireAuth, isCustomer, CustomerController.renderOrderDetails);
router.get('/customer/orders/:id/invoice', requireAuth, isCustomer, CustomerController.handleDownloadInvoice);
router.post('/customer/orders/cancel', requireAuth, isCustomer, CustomerController.handleCancelOrder);
router.post('/customer/orders/return', requireAuth, isCustomer, uploadReview.single('return_photo'), CustomerController.handleReturnRequest);

// Wishlist & Stock Alerts (FR-57)
router.get('/customer/wishlist', requireAuth, isCustomer, CustomerController.renderWishlist);
router.post('/customer/wishlist/toggle', requireAuth, isCustomer, CustomerController.handleToggleWishlist);
router.post('/customer/wishlist/remove/:productId', requireAuth, isCustomer, CustomerController.handleRemoveWishlist);
router.post('/customer/wishlist/move-to-cart/:productId', requireAuth, isCustomer, CustomerController.handleMoveWishlistToCart);
router.post('/customer/stock-alerts/subscribe', requireAuth, isCustomer, CustomerController.handleSubscribeAlert);

// Verified Reviews & Abuse Reporting (FR-9, FR-61, BR-4, BR-24)
router.post('/customer/reviews/add', requireAuth, isCustomer, uploadReviewPhotos.fields([{ name: 'review_photos', maxCount: 3 }, { name: 'review_photo', maxCount: 1 }]), CustomerController.handleAddReview);
router.post('/reviews/:id/helpful', requireAuth, CustomerController.handleToggleHelpful);
router.post('/reviews/:id/report', requireAuth, CustomerController.handleReportReview);

// Profile & Privacy Governance (FR-10, FR-78, BR-25)
router.get('/customer/profile', requireAuth, isCustomer, CustomerController.renderProfile);
router.post('/customer/profile', requireAuth, isCustomer, CustomerController.handleUpdateProfile);
router.get('/customer/profile/export-data', requireAuth, isCustomer, CustomerController.handleExportData);
router.post('/customer/profile/delete-account', requireAuth, isCustomer, CustomerController.handleDeleteAccount);
router.post('/customer/addresses/add', requireAuth, isCustomer, CustomerController.handleAddAddress);

// Store Wallet (FR-49, BR-20)
router.get('/customer/wallet', requireAuth, isCustomer, WalletController.renderWallet);
router.post('/customer/wallet/topup', requireAuth, isCustomer, WalletController.handleTopUp);

// Payment Retry & Method Switching (FR-47)
router.get('/customer/orders/:id/retry', requireAuth, isCustomer, PaymentController.renderPaymentRetry);
router.post('/customer/orders/retry-payment', requireAuth, isCustomer, PaymentController.handlePaymentRetry);

module.exports = router;
