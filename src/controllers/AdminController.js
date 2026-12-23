/**
 * Admin Controller
 * Vendor approvals, categories, user blocks, returns, audit logs, settings
 * Enforces FR-17 to FR-21, FR-32, FR-35, FR-42, FR-71, FR-73, BR-5, BR-6, BR-7, BR-12
 */

const ShopModel = require('../models/ShopModel');
const LatestProductsService = require('../services/LatestProductsService');
const CategoryModel = require('../models/CategoryModel');
const UserModel = require('../models/UserModel');
const OrderModel = require('../models/OrderModel');
const ReturnModel = require('../models/ReturnModel');
const AuditModel = require('../models/AuditModel');
const SettingModel = require('../models/SettingModel');
const RefundService = require('../services/RefundService');
const PayoutModel = require('../models/PayoutModel');
const PayoutService = require('../services/PayoutService');
const InvoicePdfGenerator = require('../adapters/pdf/InvoicePdfGenerator');
const { ORDER_STATUS } = require('../../config/constants');
const SalesService = require('../services/SalesService');
const { query } = require('../../config/database');

class AdminController {
  /**
   * Admin Dashboard (FR-71, FR-21)
   */
  static async renderDashboard(req, res) {
    try {
      const [shops, orders, users, auditLogs] = await Promise.all([
        ShopModel.getAllShops(),
        OrderModel.getAllOrders(),
        UserModel.getAll(),
        AuditModel.getLogs(10)
      ]);

      const pendingSellers = shops.filter(s => s.approval_status === 'pending');
      const deliveredOrders = orders.filter(o => o.status === ORDER_STATUS.DELIVERED);

      let totalSales = 0;
      let totalCommission = 0;
      deliveredOrders.forEach(o => {
        const itemTotal = parseFloat(o.item_total || 0);
        totalSales += itemTotal;
        totalCommission += itemTotal * 0.05;
      });

      res.render('admin/dashboard', {
        title: 'Platform Administration Dashboard',
        metrics: {
          totalUsers: users.length,
          totalShops: shops.length,
          pendingSellersCount: pendingSellers.length,
          totalOrders: orders.length,
          totalSales: totalSales.toFixed(2),
          totalCommission: totalCommission.toFixed(2)
        },
        pendingSellers,
        recentOrders: orders.slice(0, 6),
        recentAuditLogs: auditLogs
      });
    } catch (err) {
      console.error('Admin dashboard error:', err);
      res.redirect('/catalog');
    }
  }

  /**
   * Vendor Onboarding Approval (FR-17, BR-5)
   */
  static async renderSellers(req, res) {
    try {
      const shops = await ShopModel.getAllShops();
      res.render('admin/sellers', {
        title: 'Manage Vendors & Shops',
        shops,
        success: req.query.success || null,
        error: req.query.error || null
      });
    } catch (err) {
      res.redirect('/admin/dashboard');
    }
  }

  static async handleApproveSeller(req, res) {
    try {
      await ShopModel.updateApproval(req.params.shopId, 'approved');
      await AuditModel.log({
        userId: req.session.user.id,
        action: 'VENDOR_APPROVED',
        entityType: 'shop',
        entityId: req.params.shopId
      });
      res.redirect('/admin/sellers?success=Shop+approved+successfully.+Seller+can+now+list+products.');
    } catch (err) {
      res.redirect(`/admin/sellers?error=${encodeURIComponent(err.message)}`);
    }
  }

  static async handleRejectSeller(req, res) {
    const { reason } = req.body;
    try {
      await ShopModel.updateApproval(req.params.shopId, 'rejected', reason || 'Does not meet vendor criteria');
      await AuditModel.log({
        userId: req.session.user.id,
        action: 'VENDOR_REJECTED',
        entityType: 'shop',
        entityId: req.params.shopId,
        details: { reason }
      });
      res.redirect('/admin/sellers?success=Shop+application+rejected.');
    } catch (err) {
      res.redirect(`/admin/sellers?error=${encodeURIComponent(err.message)}`);
    }
  }

  /**
   * Product Categories Management (FR-35)
   */
  static async renderCategories(req, res) {
    try {
      const categories = await CategoryModel.getAll(false);
      res.render('admin/categories', {
        title: 'Manage Product Categories',
        categories,
        success: req.query.success || null,
        error: req.query.error || null
      });
    } catch (err) {
      res.redirect('/admin/dashboard');
    }
  }

  static async handleCreateCategory(req, res) {
    const { name, description, commission_rate } = req.body;
    try {
      if (!name) throw new Error('Category name is required.');
      const slug = name.toLowerCase().replace(/[^a-z0-9]/g, '-') + '-' + Math.floor(100 + Math.random() * 900);
      await CategoryModel.create({
        name,
        slug,
        description,
        commission_rate: parseFloat(commission_rate || '5.00')
      });
      res.redirect('/admin/categories?success=Category+created+successfully.');
    } catch (err) {
      res.redirect(`/admin/categories?error=${encodeURIComponent(err.message)}`);
    }
  }

  static async handleDeleteCategory(req, res) {
    try {
      await CategoryModel.delete(req.params.id);
      res.redirect('/admin/categories?success=Category+deleted.');
    } catch (err) {
      res.redirect(`/admin/categories?error=${encodeURIComponent(err.message)}`);
    }
  }

  /**
   * User Account Management (FR-18, BR-6)
   */
  static async renderUsers(req, res) {
    try {
      const roleFilter = req.query.role || null;
      const users = await UserModel.getAll(roleFilter);
      res.render('admin/users', {
        title: 'Manage User Accounts',
        users,
        roleFilter,
        success: req.query.success || null,
        error: req.query.error || null
      });
    } catch (err) {
      res.redirect('/admin/dashboard');
    }
  }

  static async handleToggleUserStatus(req, res) {
    const { userId, newStatus } = req.body;
    try {
      if (parseInt(userId, 10) === req.session.user.id) {
        throw new Error('You cannot block your own admin account.');
      }

      await UserModel.updateStatus(userId, newStatus);
      await AuditModel.log({
        userId: req.session.user.id,
        action: newStatus === 'blocked' ? 'USER_BLOCKED' : 'USER_UNBLOCKED',
        entityType: 'user',
        entityId: userId
      });

      res.redirect('/admin/users?success=User+status+updated.');
    } catch (err) {
      res.redirect(`/admin/users?error=${encodeURIComponent(err.message)}`);
    }
  }

  /**
   * Orders Oversight (FR-20)
   */
  static async renderOrders(req, res) {
    try {
      const statusFilter = req.query.status || null;
      const orders = await OrderModel.getAllOrders({ status: statusFilter });
      res.render('admin/orders', {
        title: 'Platform Orders Oversight',
        orders,
        statusFilter
      });
    } catch (err) {
      res.redirect('/admin/dashboard');
    }
  }

  /**
   * Return Requests & Dispute Review (FR-32, FR-63, BR-27)
   */
  static async renderReturns(req, res) {
    try {
      const returns = await ReturnModel.getAll();
      res.render('admin/returns', {
        title: 'Customer Return Requests',
        returns,
        success: req.query.success || null,
        error: req.query.error || null
      });
    } catch (err) {
      res.redirect('/admin/dashboard');
    }
  }

  static async handleReturnDecision(req, res) {
    const { decision, adminNotes, refundMethod } = req.body;
    try {
      await ReturnModel.updateDecision(req.params.id, decision, adminNotes, req.session.user.id);
      
      // If approved, trigger refund (seller arranges the return pickup) (FR-48, FR-63, BR-27)
      if (decision === 'approved') {
        const returnReq = await ReturnModel.findById(req.params.id);
        if (returnReq) {
          try {
            await RefundService.processOrderRefund({
              orderId: returnReq.order_id,
              reason: `Return request approved by admin: ${adminNotes || returnReq.reason}`,
              refundMethod: refundMethod || 'store_wallet',
              adminId: req.session.user.id
            });
          } catch (refundErr) {
            console.warn('Refund notice for return approval:', refundErr.message);
          }
        }
      }

      await AuditModel.log({
        userId: req.session.user.id,
        action: `RETURN_REQUEST_${decision.toUpperCase()}`,
        entityType: 'return_request',
        entityId: req.params.id,
        details: { decision, notes: adminNotes }
      });
      res.redirect('/admin/returns?success=Decision+and+refund+recorded+successfully.');
    } catch (err) {
      res.redirect(`/admin/returns?error=${encodeURIComponent(err.message)}`);
    }
  }

  /**
   * Audit Logs (FR-21, NFR-8, BR-7)
   */
  static async renderAuditLogs(req, res) {
    try {
      const actionFilter = req.query.action || null;
      const logs = await AuditModel.getLogs(150, actionFilter);
      res.render('admin/audit-logs', {
        title: 'Security & Transaction Audit Trail',
        logs,
        actionFilter
      });
    } catch (err) {
      res.redirect('/admin/dashboard');
    }
  }

  /**
   * Platform Settings (FR-42, FR-73, BR-12)
   */
  static async renderSettings(req, res) {
    try {
      const settings = await SettingModel.getAll();
      res.render('admin/settings', {
        title: 'Platform Global Settings',
        settings,
        success: req.query.success || null,
        error: req.query.error || null
      });
    } catch (err) {
      res.redirect('/admin/dashboard');
    }
  }

  static async handleUpdateSettings(req, res) {
    const { base_delivery_fee, cod_order_limit, default_commission_rate } = req.body;
    try {
      if (base_delivery_fee) await SettingModel.set('base_delivery_fee', base_delivery_fee, 'Base delivery fee in PKR');
      if (cod_order_limit) await SettingModel.set('cod_order_limit', cod_order_limit, 'Max Cash on Delivery limit in PKR');
      if (default_commission_rate) await SettingModel.set('default_commission_rate', default_commission_rate, 'Default platform commission %');

      await AuditModel.log({
        userId: req.session.user.id,
        action: 'PLATFORM_SETTINGS_UPDATED',
        entityType: 'setting',
        details: req.body
      });

      res.redirect('/admin/settings?success=Settings+updated+successfully.');
    } catch (err) {
      res.redirect(`/admin/settings?error=${encodeURIComponent(err.message)}`);
    }
  }

  /**
   * Admin View All Seller Payouts (FR-52, UC-25)
   */
  static async renderPayouts(req, res) {
    try {
      const payouts = await PayoutModel.getAll();
      res.render('admin/payouts', {
        title: 'Vendor Settlement Disbursements',
        payouts,
        success: req.query.success || null,
        error: req.query.error || null
      });
    } catch (err) {
      console.error('Admin payouts render error:', err);
      res.redirect('/admin/dashboard');
    }
  }

  /**
   * Admin Disburse Payout (FR-52)
   */
  static async handleDisbursePayout(req, res) {
    const { bankTransferRef, statementNotes } = req.body;
    try {
      await PayoutService.markPayoutPaid({
        payoutId: req.params.id,
        adminId: req.session.user.id,
        bankTransferRef,
        statementNotes
      });
      res.redirect('/admin/payouts?success=Payout+marked+as+disbursed+and+paid+successfully.');
    } catch (err) {
      res.redirect(`/admin/payouts?error=${encodeURIComponent(err.message)}`);
    }
  }

  /**
   * Admin Download Order PDF Invoice (FR-54)
   */
  static async handleDownloadInvoice(req, res) {
    try {
      const order = await OrderModel.findById(req.params.id);
      if (!order) {
        return res.status(404).render('partials/error-page', {
          title: 'Invoice Not Found',
          statusCode: 404,
          message: 'The requested order invoice could not be found.'
        });
      }
      InvoicePdfGenerator.generateInvoiceStream(order, res);
    } catch (err) {
      console.error('Invoice stream error:', err);
      res.status(500).send('Unable to generate invoice.');
    }
  }

  /**
   * Admin Payment Methods & Gateway Toggles (FR-43, BR-21, BR-29)
   */
  static async renderPaymentMethods(req, res) {
    try {
      const settings = await SettingModel.getAll();
      res.render('admin/payment-methods', {
        title: 'Payment Channel & Gateway Settings',
        settings,
        success: req.query.success || null,
        error: req.query.error || null
      });
    } catch (err) {
      res.redirect('/admin/dashboard');
    }
  }

  static async handleUpdatePaymentMethods(req, res) {
    const { enable_cod, enable_card, enable_wallet, enable_bank_qr, enable_store_wallet, cod_order_limit } = req.body;
    try {
      await SettingModel.set('enable_cod', enable_cod === '1' ? '1' : '0', 'Enable Cash on Delivery');
      await SettingModel.set('enable_card', enable_card === '1' ? '1' : '0', 'Enable Debit/Credit Card gateway');
      await SettingModel.set('enable_wallet', enable_wallet === '1' ? '1' : '0', 'Enable Mobile Wallets');
      await SettingModel.set('enable_bank_qr', enable_bank_qr === '1' ? '1' : '0', 'Enable Bank Transfer/Raast QR');
      await SettingModel.set('enable_store_wallet', enable_store_wallet === '1' ? '1' : '0', 'Enable Customer Store Wallet');
      if (cod_order_limit) {
        await SettingModel.set('cod_order_limit', String(cod_order_limit), 'Max COD order limit in PKR');
      }

      await AuditModel.log({
        userId: req.session.user.id,
        action: 'PAYMENT_CHANNELS_CONFIG_UPDATED',
        entityType: 'setting',
        details: req.body
      });

      res.redirect('/admin/payment-methods?success=Payment+channel+settings+updated+successfully.');
    } catch (err) {
      res.redirect(`/admin/payment-methods?error=${encodeURIComponent(err.message)}`);
    }
  }

  /**
   * Fraud Detection & High-Risk Management (FR-72)
   */
  static async renderFraudFlags(req, res) {
    try {
      const flaggedUsers = await query(
        `SELECT u.*, 
                (SELECT COUNT(*) FROM orders WHERE customer_id = u.id) as total_orders,
                (SELECT COUNT(*) FROM orders WHERE customer_id = u.id AND status = 'cancelled') as cancelled_orders,
                (SELECT COALESCE(SUM(total_amount), 0) FROM orders WHERE customer_id = u.id AND status = 'delivery_failed') as failed_cod_amount
         FROM users u
         WHERE u.role = 'customer' AND (u.failed_cod_count > 0 OR u.is_high_risk = 1)
         ORDER BY u.failed_cod_count DESC, u.is_high_risk DESC`
      );

      res.render('admin/fraud-flags', {
        title: 'Fraud Detection & Risk Management',
        flaggedUsers,
        success: req.query.success || null,
        error: req.query.error || null
      });
    } catch (err) {
      console.error('Fraud flags error:', err);
      res.redirect('/admin/dashboard');
    }
  }

  static async handleToggleHighRisk(req, res) {
    const { userId, isHighRisk } = req.body;
    try {
      await query('UPDATE users SET is_high_risk = ? WHERE id = ?', [isHighRisk === '1' ? 1 : 0, userId]);
      await AuditModel.log({
        userId: req.session.user.id,
        action: isHighRisk === '1' ? 'FLAGGED_HIGH_RISK' : 'CLEARED_HIGH_RISK',
        entityType: 'user',
        entityId: userId
      });
      res.redirect('/admin/fraud-flags?success=User+risk+status+updated.');
    } catch (err) {
      res.redirect(`/admin/fraud-flags?error=${encodeURIComponent(err.message)}`);
    }
  }

  // ===================== Admin Progress page =====================
  /**
   * Platform progress: sales over time, fulfilment rate, live sale campaigns, shop leaderboard
   * and the things that need the admin's attention. Read-only except the sale switches,
   * which post to the existing /admin/sales/:key/toggle route.
   */
  static async renderProgress(req, res) {
    const RANGES = { today: 'Today', '7d': '7 days', '30d': '30 days', all: 'All time' };
    const range = RANGES[req.query.range] ? req.query.range : '30d';
    const months = req.query.months === '12' ? 12 : 6;
    const now = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    const sql = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
    const DAY = 24 * 60 * 60 * 1000;

    let start = null;
    if (range === 'today') start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    else if (range === '7d') start = new Date(now.getTime() - 7 * DAY);
    else if (range === '30d') start = new Date(now.getTime() - 30 * DAY);
    const prevStart = start ? new Date(start.getTime() - (now.getTime() - start.getTime())) : null;

    // One failing widget must not take the whole page down
    const safe = async (fn, fallback) => { try { return await fn(); } catch (e) { console.error('Progress widget error:', e.message); return fallback; } };

    const totalsSql = `
      SELECT COUNT(*) AS orders,
             COALESCE(SUM(status = 'delivered'), 0) AS delivered,
             COALESCE(SUM(status IN ('cancelled','rejected','payment_expired','delivery_failed')), 0) AS failed,
             COALESCE(SUM(status IN ('awaiting_payment','placed','confirmed','packed','in_transit')), 0) AS active,
             COALESCE(SUM(CASE WHEN status = 'delivered' THEN item_total END), 0) AS revenue,
             COALESCE(SUM(CASE WHEN status = 'delivered' THEN (CASE WHEN commission_amount > 0 THEN commission_amount ELSE item_total * commission_rate / 100 END) END), 0) AS commission
        FROM orders`;
    const totalsFor = async (from, to) => {
      const where = []; const params = [];
      if (from) { where.push('placed_at >= ?'); params.push(sql(from)); }
      if (to) { where.push('placed_at < ?'); params.push(sql(to)); }
      const rows = await query(totalsSql + (where.length ? ' WHERE ' + where.join(' AND ') : ''), params);
      const r = rows[0] || {};
      return {
        orders: Number(r.orders || 0), delivered: Number(r.delivered || 0), failed: Number(r.failed || 0), active: Number(r.active || 0),
        revenue: parseFloat(r.revenue || 0), commission: parseFloat(r.commission || 0)
      };
    };

    const monthStart = new Date(now.getFullYear(), now.getMonth() - (months - 1), 1);

    const [cur, prev, monthRows, topShops, counts, campaigns] = await Promise.all([
      safe(() => totalsFor(start, null), { orders: 0, delivered: 0, failed: 0, active: 0, revenue: 0, commission: 0 }),
      prevStart ? safe(() => totalsFor(prevStart, start), null) : Promise.resolve(null),
      safe(() => query(
        `SELECT DATE_FORMAT(placed_at, '%Y-%m') AS ym, COALESCE(SUM(item_total), 0) AS revenue
           FROM orders WHERE status = 'delivered' AND placed_at >= ? GROUP BY ym`, [sql(monthStart)]), []),
      safe(() => query(
        `SELECT COALESCE(s.name, 'Multi-Shop Order') AS name, COUNT(*) AS orders, COALESCE(SUM(o.item_total), 0) AS revenue
           FROM orders o LEFT JOIN shops s ON o.shop_id = s.id
          WHERE o.status = 'delivered' ${start ? 'AND o.placed_at >= ?' : ''}
          GROUP BY o.shop_id, s.name ORDER BY revenue DESC LIMIT 4`, start ? [sql(start)] : []), []),
      safe(async () => {
        const one = async (q) => Number(((await query(q))[0] || {}).n || 0);
        const [pendingShops, approvedShops, pendingPayouts, pendingReturns, highRisk, lowStock, users, products] = await Promise.all([
          one(`SELECT COUNT(*) AS n FROM shops WHERE approval_status = 'pending'`),
          one(`SELECT COUNT(*) AS n FROM shops WHERE approval_status = 'approved'`),
          one(`SELECT COUNT(*) AS n FROM seller_payouts WHERE status IN ('pending_approval','approved')`),
          one(`SELECT COUNT(*) AS n FROM return_requests WHERE decision = 'pending'`),
          one(`SELECT COUNT(*) AS n FROM users WHERE is_high_risk = 1`),
          one(`SELECT COUNT(*) AS n FROM products WHERE is_active = 1 AND stock_qty <= low_stock_threshold`),
          one(`SELECT COUNT(*) AS n FROM users`),
          one(`SELECT COUNT(*) AS n FROM products WHERE is_active = 1`)
        ]);
        return { pendingShops, approvedShops, pendingPayouts, pendingReturns, highRisk, lowStock, users, products };
      }, { pendingShops: 0, approvedShops: 0, pendingPayouts: 0, pendingReturns: 0, highRisk: 0, lowStock: 0, users: 0, products: 0 }),
      safe(() => SalesService.getCampaigns(now), [])
    ]);

    // Monthly series, gaps filled with 0
    const byMonth = new Map(monthRows.map(r => [r.ym, parseFloat(r.revenue)]));
    const series = [];
    for (let i = months - 1; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const ym = `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
      series.push({ label: d.toLocaleString('en-GB', { month: 'short' }), value: byMonth.get(ym) || 0, current: i === 0 });
    }

    // Live sale first, then the next ones coming up
    const order = { live: 0, pre_sale: 1, upcoming: 2, off: 3, ended: 4 };
    const sorted = campaigns.slice().sort((a, b) => (order[a.state] - order[b.state]) || (a.start - b.start));
    const featured = sorted[0] || null;
    const others = sorted.slice(1, 5); // fills the 2x2 switch grid

    const delta = (a, b) => (b === null || b === undefined || !b) ? null : Math.round(((a - b) / b) * 1000) / 10;
    const fulfilment = cur.orders ? Math.round((cur.delivered / cur.orders) * 1000) / 10 : 0;

    res.render('admin/progress', {
      title: 'Admin Progress',
      range, ranges: RANGES, months, now,
      cur, deltas: prev ? { revenue: delta(cur.revenue, prev.revenue), orders: delta(cur.orders, prev.orders), commission: delta(cur.commission, prev.commission) } : null,
      avgOrder: cur.delivered ? cur.revenue / cur.delivered : 0,
      fulfilment, series, topShops, counts, featured, others,
      success: req.query.success || null,
      error: req.query.error || null
    });
  }

  // ===================== Sales Manager (admin only) =====================
  static async renderSales(req, res) {
    try {
      const campaigns = await SalesService.getCampaigns(new Date());
      const requested = req.query.tab;
      const active = campaigns.find(c => c.key === requested) || campaigns.find(c => c.state === 'live') || campaigns[0];
      res.render('admin/sales', {
        title: 'Sales Manager',
        campaigns,
        activeKey: requested === 'new' ? 'new' : (active ? active.key : 'new'),
        hiddenCount: await SalesService.countHidden(),
        success: req.query.success || null,
        error: req.query.error || null
      });
    } catch (err) {
      console.error('Sales page error:', err);
      res.redirect('/admin/dashboard');
    }
  }

  static async _salesDone(req, res, key, action, msg, extra = {}) {
    await AuditModel.log({ userId: req.session.user.id, action, entityType: 'sale_campaign', entityId: key, details: extra });
    if (req.body && req.body.back === 'progress') return res.redirect(`/admin/progress?success=${encodeURIComponent(msg)}`);
    res.redirect(`/admin/sales?tab=${encodeURIComponent(key)}&success=${encodeURIComponent(msg)}`);
  }

  static async handleSalesCreate(req, res) {
    try {
      const key = await SalesService.createCampaign(req.body);
      await AdminController._salesDone(req, res, key, 'SALE_CAMPAIGN_CREATED', 'Campaign created and applied to all categories. Remove any category you do not want.', { name: req.body.name });
    } catch (err) {
      res.redirect(`/admin/sales?tab=new&error=${encodeURIComponent(err.message)}`);
    }
  }

  static async handleSalesSave(req, res) {
    const key = req.params.key;
    try {
      await SalesService.saveCampaign(key, req.body);
      await AdminController._salesDone(req, res, key, 'SALE_CAMPAIGN_UPDATED', 'Sale saved. Prices were updated.', { percent: req.body.default_percent });
    } catch (err) {
      res.redirect(`/admin/sales?tab=${encodeURIComponent(key)}&error=${encodeURIComponent(err.message)}`);
    }
  }

  static async handleSalesToggle(req, res) {
    const key = req.params.key;
    try {
      await SalesService.toggleCampaign(key);
      await AdminController._salesDone(req, res, key, 'SALE_CAMPAIGN_TOGGLED', 'Sale switched.');
    } catch (err) {
      res.redirect(`/admin/sales?tab=${encodeURIComponent(key)}&error=${encodeURIComponent(err.message)}`);
    }
  }

  static async handleSalesCategory(req, res) {
    const { key, catId, mode } = req.params;
    try {
      await SalesService.setCategory(key, parseInt(catId, 10), mode === 'add');
      await AdminController._salesDone(req, res, key, 'SALE_CATEGORY_' + (mode === 'add' ? 'ADDED' : 'REMOVED'), mode === 'add' ? 'Category added to the sale.' : 'Category removed from the sale.', { categoryId: catId });
    } catch (err) {
      res.redirect(`/admin/sales?tab=${encodeURIComponent(key)}&error=${encodeURIComponent(err.message)}`);
    }
  }

  static async handleSalesAllCategories(req, res) {
    const { key, mode } = req.params;
    try {
      await SalesService.setAllCategories(key, mode === 'add');
      await AdminController._salesDone(req, res, key, 'SALE_ALL_CATEGORIES_' + (mode === 'add' ? 'ADDED' : 'REMOVED'), mode === 'add' ? 'All categories added.' : 'All categories removed from this sale.');
    } catch (err) {
      res.redirect(`/admin/sales?tab=${encodeURIComponent(key)}&error=${encodeURIComponent(err.message)}`);
    }
  }

  static async _salesAction(req, res, key, fn, action, msg) {
    try {
      const result = await fn();
      const target = typeof result === 'string' ? result : key;
      await AdminController._salesDone(req, res, target, action, msg, { by: 'admin' });
    } catch (err) {
      res.redirect(`/admin/sales?tab=${encodeURIComponent(key)}&error=${encodeURIComponent(err.message)}`);
    }
  }

  static handleSalesStartNow(req, res) {
    return AdminController._salesAction(req, res, req.params.key, () => SalesService.startNow(req.params.key), 'SALE_CAMPAIGN_STARTED_NOW', 'Sale started now. Sale prices are live.');
  }

  static handleSalesEndNow(req, res) {
    return AdminController._salesAction(req, res, req.params.key, () => SalesService.endNow(req.params.key), 'SALE_CAMPAIGN_ENDED_NOW', 'Sale ended. Prices are back to normal.');
  }

  static handleSalesReset(req, res) {
    return AdminController._salesAction(req, res, req.params.key, () => SalesService.resetToDefault(req.params.key), 'SALE_CAMPAIGN_RESET', 'Sale reset to its default settings.');
  }

  static handleSalesDuplicate(req, res) {
    return AdminController._salesAction(req, res, req.params.key, () => SalesService.duplicateCampaign(req.params.key), 'SALE_CAMPAIGN_DUPLICATED', 'Sale copied. Set its dates and save.');
  }

  static async handleSalesRestoreHidden(req, res) {
    try {
      await SalesService.restoreHidden();
      await AuditModel.log({ userId: req.session.user.id, action: 'SALE_CAMPAIGNS_RESTORED', entityType: 'sale_campaign', entityId: 'all' });
      res.redirect('/admin/sales?success=Removed+sales+restored.');
    } catch (err) {
      res.redirect(`/admin/sales?error=${encodeURIComponent(err.message)}`);
    }
  }

  static async handleSalesDelete(req, res) {
    const key = req.params.key;
    try {
      await SalesService.deleteCampaign(key);
      await AuditModel.log({ userId: req.session.user.id, action: 'SALE_CAMPAIGN_DELETED', entityType: 'sale_campaign', entityId: key });
      res.redirect('/admin/sales?success=Sale+removed.');
    } catch (err) {
      res.redirect(`/admin/sales?tab=${encodeURIComponent(key)}&error=${encodeURIComponent(err.message)}`);
    }
  }

  static async handleSalesSync(req, res) {
    try {
      await SalesService.sync();
      res.redirect(`/admin/sales?tab=${encodeURIComponent(req.query.tab || '')}&success=Prices+re-applied.`);
    } catch (err) {
      res.redirect(`/admin/sales?error=${encodeURIComponent(err.message)}`);
    }
  }
  // ---- Products by seller (admin can see who posted each product) ----
  static async renderProducts(req, res) {
    try {
      const shopId = parseInt(req.query.shop, 10) || 0;
      const q = String(req.query.q || '').trim().slice(0, 80);
      const status = ['active', 'hidden'].includes(req.query.status) ? req.query.status : '';
      const perPage = 50;
      const page = Math.max(1, parseInt(req.query.page, 10) || 1);

      const where = [], params = [];
      if (shopId) { where.push('p.shop_id = ?'); params.push(shopId); }
      if (q) { where.push('(p.name LIKE ? OR p.sku LIKE ?)'); params.push(`%${q}%`, `%${q}%`); }
      if (status) { where.push('p.is_active = ?'); params.push(status === 'active' ? 1 : 0); }
      const whereSql = where.length ? 'WHERE ' + where.join(' AND ') : '';

      const [{ total }] = await query(`SELECT COUNT(*) AS total FROM products p ${whereSql}`, params);
      const offset = (page - 1) * perPage;
      const products = await query(
        `SELECT p.id, p.name, p.sku, p.price, p.stock_qty, p.is_active, p.image_url, p.created_at,
                c.name AS category_name, s.id AS shop_id, s.name AS shop_name,
                u.id AS seller_id, u.name AS seller_name, u.email AS seller_email, u.role AS owner_role
           FROM products p
           JOIN categories c ON c.id = p.category_id
           JOIN shops s ON s.id = p.shop_id
           JOIN users u ON u.id = s.seller_id
           ${whereSql}
          ORDER BY p.created_at DESC, p.id DESC
          LIMIT ${perPage} OFFSET ${offset}`, params);
      const sellers = await query(
        `SELECT s.id, s.name AS shop_name, s.approval_status, u.name AS seller_name, u.role AS owner_role, COUNT(p.id) AS product_count
           FROM shops s JOIN users u ON u.id = s.seller_id
           LEFT JOIN products p ON p.shop_id = s.id
          GROUP BY s.id, s.name, s.approval_status, u.name, u.role ORDER BY s.name`);
      const [{ notSellerOwned }] = await query(
        `SELECT COUNT(*) AS notSellerOwned FROM products p
           JOIN shops s ON s.id = p.shop_id JOIN users u ON u.id = s.seller_id
          WHERE u.role <> 'seller'`);

      res.render('admin/products', {
        title: 'Products by Seller',
        products, sellers, total, page, notSellerOwned,
        pages: Math.max(1, Math.ceil(total / perPage)),
        filters: { shop: shopId, q, status },
        success: req.query.success || null,
        error: req.query.error || null
      });
    } catch (err) {
      console.error('Admin products error:', err.message);
      res.redirect('/admin/dashboard');
    }
  }

  static async renderSellerDetails(req, res) {
    try {
      const shop = await ShopModel.findById(req.params.shopId);
      if (!shop) return res.redirect('/admin/sellers?error=Seller+not+found.');
      const [seller] = await query(
        'SELECT id, name, email, phone, role, status, is_high_risk, created_at, last_activity FROM users WHERE id = ?',
        [shop.seller_id]);
      const products = await query(
        `SELECT p.id, p.name, p.sku, p.price, p.stock_qty, p.is_active, p.image_url, p.created_at, c.name AS category_name
           FROM products p JOIN categories c ON c.id = p.category_id
          WHERE p.shop_id = ? ORDER BY p.created_at DESC, p.id DESC`, [shop.id]);
      const [orderStats] = await query(
        'SELECT COUNT(*) AS orders, COALESCE(SUM(total_amount), 0) AS sales FROM orders WHERE shop_id = ?', [shop.id]);
      res.render('admin/seller-details', {
        title: `Seller: ${shop.name}`,
        shop, seller, products, orderStats
      });
    } catch (err) {
      console.error('Admin seller details error:', err.message);
      res.redirect('/admin/sellers?error=Could+not+load+seller+details.');
    }
  }

  // Move one product to a seller's shop
  static async handleAssignProduct(req, res) {
    const back = (typeof req.body.back === 'string' && req.body.back.startsWith('/admin/products')) ? req.body.back : '/admin/products';
    const join = back.includes('?') ? '&' : '?';
    try {
      const shopId = parseInt(req.body.shopId, 10);
      const [target] = await query(
        `SELECT s.id, s.name, s.approval_status, u.role FROM shops s JOIN users u ON u.id = s.seller_id WHERE s.id = ?`, [shopId]);
      if (!target || target.role !== 'seller') throw new Error('Pick a real seller shop.');
      if (target.approval_status !== 'approved') throw new Error('That shop is not approved yet.');
      const result = await query('UPDATE products SET shop_id = ? WHERE id = ?', [shopId, req.params.id]);
      if (!result.affectedRows) throw new Error('Product not found.');
      await AuditModel.log({
        userId: req.session.user.id, action: 'PRODUCT_SELLER_ASSIGNED', entityType: 'product',
        entityId: req.params.id, details: { shopId, shop: target.name }
      });
      res.redirect(`${back}${join}success=${encodeURIComponent('Product now belongs to ' + target.name + '.')}`);
    } catch (err) {
      res.redirect(`${back}${join}error=${encodeURIComponent(err.message)}`);
    }
  }

  // Give every product that is owned by the admin account (or any non-seller) to the right seller, by category
  static async handleAssignByCategory(req, res) {
    const SELLER_FOR_CATEGORY = {
      'Chakwal Sweets & Rewri': 'pehlwan@uocmarketplace.pk',
      'Mobiles & Accessories': 'almadina@uocmarketplace.pk',
      'Organic Farm & Grocery': 'dhani@uocmarketplace.pk',
      'Apparel & Footwear': 'sana.fashion@uocmarketplace.pk',
      'Home & Hardware': 'rana.hardware@uocmarketplace.pk',
      'Bike Parts & Auto Care': 'bilal.bike@cartaura.pk',
      'Home Decor & Living': 'naveed.decor@cartaura.pk',
      'Kitchen & Daily Essentials': 'naveed.decor@cartaura.pk',
      'Beauty, Cosmetics & Makeup': 'faiza.glam@cartaura.pk',
      'Baby Care & Maternity': 'saima.baby@cartaura.pk'
    };
    try {
      let moved = 0;
      for (const [catName, email] of Object.entries(SELLER_FOR_CATEGORY)) {
        const [shop] = await query(
          `SELECT s.id FROM shops s JOIN users u ON u.id = s.seller_id
            WHERE u.email = ? AND u.role = 'seller' AND s.approval_status = 'approved'`, [email]);
        const [cat] = await query('SELECT id FROM categories WHERE name = ?', [catName]);
        if (!shop || !cat) continue;
        const r = await query(
          `UPDATE products p
              JOIN shops s ON s.id = p.shop_id
              JOIN users u ON u.id = s.seller_id
              SET p.shop_id = ?
            WHERE u.role <> 'seller' AND p.category_id = ?`, [shop.id, cat.id]);
        moved += r.affectedRows || 0;
      }
      await AuditModel.log({
        userId: req.session.user.id, action: 'PRODUCTS_ASSIGNED_TO_SELLERS', entityType: 'product',
        entityId: 0, details: { moved }
      });
      const [{ left }] = await query(
        `SELECT COUNT(*) AS \`left\` FROM products p JOIN shops s ON s.id = p.shop_id JOIN users u ON u.id = s.seller_id WHERE u.role <> 'seller'`);
      const msg = left
        ? `Moved ${moved} products to sellers. ${left} still have no seller (their category has no matching seller): pick a seller for each one below.`
        : `Moved ${moved} products to sellers. Every product now belongs to a seller.`;
      res.redirect(`/admin/products?${left ? 'error' : 'success'}=${encodeURIComponent(msg)}`);
    } catch (err) {
      res.redirect(`/admin/products?error=${encodeURIComponent(err.message)}`);
    }
  }

  // Replace the catalog with the latest products, each owned by the right seller (preview or apply)
  static async handleLoadLatestProducts(req, res) {
    const apply = req.body.mode === 'apply';
    const result = await LatestProductsService.run({ apply });
    res.render('admin/products-import', { title: 'Load latest products', result, apply });
  }

}

module.exports = AdminController;
