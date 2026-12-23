/**
 * Seller Routes
 * Role-protected for Sellers (BR-8)
 */

const express = require('express');
const router = express.Router();
const SellerController = require('../controllers/SellerController');
const { requireAuth } = require('../middleware/auth');
const { isSeller } = require('../middleware/rbac');
const upload = require('../middleware/upload');
const multer = require('multer');
const uploadCsv = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024 } });

router.use('/seller', requireAuth, isSeller);

router.get('/seller/dashboard', SellerController.renderDashboard);
router.get('/seller/shop', SellerController.renderShopProfile);
router.post('/seller/shop', upload.single('logo'), SellerController.handleUpdateShopProfile);

// Products & Bulk CSV (FR-12, FR-13, FR-59, FR-60, FR-67)
router.get('/seller/products', SellerController.renderProducts);
router.get('/seller/products/bulk', SellerController.renderBulkProducts);
router.get('/seller/products/bulk/template', SellerController.handleDownloadTemplate);
router.post('/seller/products/bulk/upload', uploadCsv.single('csv_file'), SellerController.handleBulkUpload);
router.get('/seller/products/export/csv', SellerController.handleExportProducts);

router.get('/seller/products/new', SellerController.renderProductForm);
router.post('/seller/products/new', upload.single('image'), SellerController.handleSaveProduct);
router.get('/seller/products/:id/edit', SellerController.renderProductForm);
router.post('/seller/products/:id/edit', upload.single('image'), SellerController.handleSaveProduct);
router.post('/seller/products/:id/delete', SellerController.handleDeleteProduct);
router.post('/seller/products/stock/update', SellerController.handleUpdateStock);

// Product Variants (FR-59)
router.post('/seller/products/:id/variants/add', SellerController.handleAddVariant);
router.post('/seller/products/variants/:id/delete', SellerController.handleDeleteVariant);

// Orders
router.get('/seller/orders', SellerController.renderOrders);
router.get('/seller/orders/:id', SellerController.renderOrderDetails);
router.get('/seller/orders/:id/invoice', SellerController.handleDownloadInvoice);
router.post('/seller/orders/:id/confirm', SellerController.requireOwnOrder, SellerController.handleConfirmOrder);
router.post('/seller/orders/:id/reject', SellerController.requireOwnOrder, SellerController.handleRejectOrder);
router.post('/seller/orders/:id/pack', SellerController.requireOwnOrder, SellerController.handlePackOrder);
router.post('/seller/orders/:id/ship', SellerController.requireOwnOrder, SellerController.handleShipOrder);
router.post('/seller/orders/:id/deliver', SellerController.requireOwnOrder, SellerController.handleDeliverOrder);
router.post('/seller/orders/:id/delivery-failed', SellerController.requireOwnOrder, SellerController.handleFailDelivery);

// Reviews & Reports
router.get('/seller/reviews', SellerController.renderReviews);
router.post('/seller/reviews/reply', SellerController.handleReplyReview);
router.get('/seller/reports', SellerController.renderSalesReports);

// Payouts & Settlements (FR-51, FR-52, BR-17, BR-18)
router.get('/seller/payouts', SellerController.renderPayouts);
router.post('/seller/payouts/generate', SellerController.handleGeneratePayout);

module.exports = router;
