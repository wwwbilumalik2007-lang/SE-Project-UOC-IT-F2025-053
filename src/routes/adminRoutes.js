/**
 * Admin Routes
 * Role-protected for Platform Administrators (BR-8)
 */

const express = require('express');
const router = express.Router();
const AdminController = require('../controllers/AdminController');
const ChatController = require('../controllers/ChatController');
const { requireAuth } = require('../middleware/auth');
const { isAdmin } = require('../middleware/rbac');

router.use('/admin', requireAuth, isAdmin);

router.get('/admin/dashboard', AdminController.renderDashboard);
router.get('/admin/progress', AdminController.renderProgress);
router.get('/admin/disputes', ChatController.renderAdminDisputes);

// Vendors
router.get('/admin/sellers', AdminController.renderSellers);
router.get('/admin/sellers/:shopId', AdminController.renderSellerDetails);
router.get('/admin/products', AdminController.renderProducts);
router.post('/admin/products/load-latest', AdminController.handleLoadLatestProducts);
router.post('/admin/sellers/:shopId/approve', AdminController.handleApproveSeller);
router.post('/admin/sellers/:shopId/reject', AdminController.handleRejectSeller);

// Categories
router.get('/admin/categories', AdminController.renderCategories);
router.post('/admin/categories/create', AdminController.handleCreateCategory);
router.post('/admin/categories/:id/delete', AdminController.handleDeleteCategory);

// Sales Manager (only admin controls sales)
router.get('/admin/sales', AdminController.renderSales);
router.post('/admin/sales/create', AdminController.handleSalesCreate);
router.post('/admin/sales/sync', AdminController.handleSalesSync);
router.post('/admin/sales/:key/save', AdminController.handleSalesSave);
router.post('/admin/sales/:key/toggle', AdminController.handleSalesToggle);
router.post('/admin/sales/:key/delete', AdminController.handleSalesDelete);
router.post('/admin/sales/restore-hidden', AdminController.handleSalesRestoreHidden);
router.post('/admin/sales/:key/start-now', AdminController.handleSalesStartNow);
router.post('/admin/sales/:key/end-now', AdminController.handleSalesEndNow);
router.post('/admin/sales/:key/reset', AdminController.handleSalesReset);
router.post('/admin/sales/:key/duplicate', AdminController.handleSalesDuplicate);
['add', 'remove'].forEach((mode) => {
  router.post(`/admin/sales/:key/category/:catId/${mode}`, (req, res, next) => { req.params.mode = mode; return AdminController.handleSalesCategory(req, res, next); });
  router.post(`/admin/sales/:key/all-categories/${mode}`, (req, res, next) => { req.params.mode = mode; return AdminController.handleSalesAllCategories(req, res, next); });
});

// Users
router.get('/admin/users', AdminController.renderUsers);
router.post('/admin/users/toggle-status', AdminController.handleToggleUserStatus);

// Orders & Returns
router.get('/admin/orders', AdminController.renderOrders);
router.get('/admin/orders/:id/invoice', AdminController.handleDownloadInvoice);
router.get('/admin/returns', AdminController.renderReturns);
router.post('/admin/returns/:id/decision', AdminController.handleReturnDecision);

// Payouts (FR-52, UC-25)
router.get('/admin/payouts', AdminController.renderPayouts);
router.post('/admin/payouts/:id/disburse', AdminController.handleDisbursePayout);

// Fraud Flags & Risk Management (FR-72)
router.get('/admin/fraud-flags', AdminController.renderFraudFlags);
router.post('/admin/fraud-flags/toggle', AdminController.handleToggleHighRisk);

// Audit & Settings
router.get('/admin/audit-logs', AdminController.renderAuditLogs);
router.get('/admin/settings', AdminController.renderSettings);
router.post('/admin/settings', AdminController.handleUpdateSettings);
router.get('/admin/payment-methods', AdminController.renderPaymentMethods);
router.post('/admin/payment-methods', AdminController.handleUpdatePaymentMethods);

module.exports = router;
