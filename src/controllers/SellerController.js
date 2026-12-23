/**
 * Seller Controller
 * Storefront setup, product inventory, order handling, reviews, sales reports
 * Enforces FR-11 to FR-16, FR-33, BR-5
 */

const ShopModel = require('../models/ShopModel');
const ProductModel = require('../models/ProductModel');
const CategoryModel = require('../models/CategoryModel');
const OrderModel = require('../models/OrderModel');
const ReviewModel = require('../models/ReviewModel');
const OrderService = require('../services/OrderService');
const PayoutService = require('../services/PayoutService');
const InvoicePdfGenerator = require('../adapters/pdf/InvoicePdfGenerator');
const AuditModel = require('../models/AuditModel');
const { ORDER_STATUS } = require('../../config/constants');
const { query } = require('../../config/database');

class SellerController {
  /**
   * Seller Dashboard (FR-69, FR-16)
   */
  static async renderDashboard(req, res) {
    try {
      const sellerId = req.session.user.id;
      const shop = await ShopModel.findBySellerId(sellerId);
      if (!shop) {
        return res.redirect('/seller/shop/setup');
      }

      const products = await ProductModel.getByShop(shop.id);
      const orders = await OrderModel.getSellerOrders(shop.id);

      // Low stock products alert (FR-13)
      const lowStockProducts = products.filter(p => p.stock_qty <= p.low_stock_threshold);

      // Sales metrics
      let totalSales = 0;
      let deliveredOrdersCount = 0;
      orders.forEach(o => {
        if (o.status === ORDER_STATUS.DELIVERED && o.payment_status === 'paid') {
          totalSales += parseFloat(o.item_total);
          deliveredOrdersCount++;
        }
      });

      // 7-Day Revenue Trend (FR-66)
      const salesTrend = await query(
        `SELECT DATE(o.placed_at) as sale_date, 
                COUNT(o.id) as order_count, 
                COALESCE(SUM(o.item_total), 0) as daily_revenue
         FROM orders o
         WHERE o.shop_id = ? AND o.status != 'cancelled'
           AND o.placed_at >= DATE_SUB(CURDATE(), INTERVAL 7 DAY)
         GROUP BY DATE(o.placed_at)
         ORDER BY sale_date ASC`,
        [shop.id]
      );

      // Top Selling Products (FR-66)
      const topProducts = await query(
        `SELECT p.name, 
                COALESCE(SUM(oi.quantity), 0) as units_sold,
                COALESCE(SUM(oi.subtotal), 0) as product_revenue
         FROM order_items oi
         JOIN products p ON oi.product_id = p.id
         JOIN orders o ON oi.order_id = o.id
         WHERE p.shop_id = ? AND o.status != 'cancelled'
         GROUP BY p.id
         ORDER BY units_sold DESC
         LIMIT 5`,
        [shop.id]
      );

      const inStockCount = products.filter(p => p.stock_qty > p.low_stock_threshold).length;
      const lowStockCount = products.filter(p => p.stock_qty > 0 && p.stock_qty <= p.low_stock_threshold).length;
      const outOfStockCount = products.filter(p => p.stock_qty === 0).length;

      res.render('seller/dashboard', {
        title: 'Seller Dashboard',
        shop,
        productsCount: products.length,
        ordersCount: orders.length,
        newOrdersCount: orders.filter(o => o.status === ORDER_STATUS.PLACED).length,
        deliveredOrdersCount,
        totalSales: totalSales.toFixed(2),
        lowStockProducts,
        recentOrders: orders.slice(0, 5),
        salesTrend,
        topProducts,
        inventoryHealth: { inStockCount, lowStockCount, outOfStockCount }
      });
    } catch (err) {
      console.error('Seller dashboard error:', err);
      res.redirect('/catalog');
    }
  }

  /**
   * Shop Profile Setup / View (FR-11)
   */
  static async renderShopProfile(req, res) {
    try {
      const shop = await ShopModel.findBySellerId(req.session.user.id);
      res.render('seller/shop-profile', {
        title: 'Shop Storefront Profile',
        shop,
        success: req.query.updated ? 'Shop storefront updated successfully.' : null,
        error: null
      });
    } catch (err) {
      res.redirect('/seller/dashboard');
    }
  }

  static async handleUpdateShopProfile(req, res) {
    const { name, description, address, phone } = req.body;
    try {
      const shop = await ShopModel.findBySellerId(req.session.user.id);
      let logoUrl = null;
      if (req.file) {
        logoUrl = `/uploads/${req.file.filename}`;
      }

      if (shop) {
        await ShopModel.update(shop.id, {
          name,
          description,
          address,
          phone,
          logo_url: logoUrl
        });
      } else {
        const slug = name.toLowerCase().replace(/[^a-z0-9]/g, '-') + '-' + Math.floor(100 + Math.random() * 900);
        await ShopModel.create({
          seller_id: req.session.user.id,
          name,
          slug,
          description,
          address,
          phone,
          logo_url: logoUrl
        });
      }

      res.redirect('/seller/shop?updated=1');
    } catch (err) {
      console.error('Update shop profile error:', err);
      res.redirect('/seller/shop');
    }
  }

  /**
   * Products Management (FR-12, FR-13)
   */
  static async renderProducts(req, res) {
    try {
      const shop = await ShopModel.findBySellerId(req.session.user.id);
      if (!shop) return res.redirect('/seller/shop/setup');

      const products = await ProductModel.getByShop(shop.id);
      res.render('seller/products', {
        title: 'Manage Products & Stock',
        shop,
        products,
        success: req.query.success || null,
        error: req.query.error || null
      });
    } catch (err) {
      res.redirect('/seller/dashboard');
    }
  }

  static async renderProductForm(req, res) {
    try {
      const shop = await ShopModel.findBySellerId(req.session.user.id);
      if (!shop) return res.redirect('/seller/shop/setup');

      // Check BR-5: Seller can list products only after admin approves the shop
      if (shop.approval_status !== 'approved') {
        return res.render('seller/pending-approval', {
          title: 'Shop Pending Approval',
          shop
        });
      }

      const categories = await CategoryModel.getAll(true);
      let product = null;
      let variants = [];

      if (req.params.id) {
        product = await ProductModel.findById(req.params.id);
        if (!product || product.shop_id !== shop.id) {
          return res.redirect('/seller/products');
        }
        const ProductVariantModel = require('../models/ProductVariantModel');
        variants = await ProductVariantModel.getByProductId(product.id);
      }

      res.render('seller/product-form', {
        title: product ? 'Edit Product' : 'Add New Product',
        shop,
        categories,
        product,
        variants,
        error: req.query.error || null,
        success: req.query.variant_added ? 'Variant added successfully.' : (req.query.variant_deleted ? 'Variant deleted.' : null)
      });
    } catch (err) {
      res.redirect('/seller/products');
    }
  }

  static async handleSaveProduct(req, res) {
    const { category_id, name, description, sku, price, sale_price, stock_qty, low_stock_threshold, is_active } = req.body;
    try {
      const shop = await ShopModel.findBySellerId(req.session.user.id);
      if (!shop || shop.approval_status !== 'approved') {
        throw new Error('Your shop must be approved by an administrator before adding products.');
      }

      if (!name || !sku || !price || !category_id) {
        throw new Error('Name, Category, SKU, and Price are required fields.');
      }

      const imageFile = req.file || null;

      let imageUrl = null;
      if (imageFile) {
        imageUrl = `/uploads/${imageFile.filename}`;
      } else if (req.body.image_url && req.body.image_url.trim()) {
        imageUrl = req.body.image_url.trim();
      }

      let slug = name.toLowerCase().replace(/[^a-z0-9]/g, '-') + '-' + Math.floor(100 + Math.random() * 900);
      if (req.params.id) {
        // editing: keep the existing slug (and product link) unless the name itself changed
        const current = await ProductModel.findById(req.params.id);
        if (current && current.shop_id === shop.id && current.name === name.trim()) slug = current.slug;
      }

      if (req.params.id) {
        // Edit existing product
        await ProductModel.update(req.params.id, shop.id, {
          category_id,
          name,
          slug,
          description,
          sku,
          price: parseFloat(price),
          stock_qty: parseInt(stock_qty, 10),
          low_stock_threshold: parseInt(low_stock_threshold || '5', 10),
          image_url: imageUrl,
          is_active: is_active === '1' ? 1 : 0
        });
      } else {
        // Create new product
        await ProductModel.create({
          shop_id: shop.id,
          category_id,
          name,
          slug,
          description,
          sku,
          price: parseFloat(price),
          stock_qty: parseInt(stock_qty, 10),
          low_stock_threshold: parseInt(low_stock_threshold || '5', 10),
          image_url: imageUrl
        });
      }

      res.redirect('/seller/products?success=Product+saved+successfully.');
    } catch (err) {
      console.error('Save product error:', err.message);
      const categories = await CategoryModel.getAll(true);
      const shop = await ShopModel.findBySellerId(req.session.user.id);
      res.render('seller/product-form', {
        title: req.params.id ? 'Edit Product' : 'Add New Product',
        shop,
        categories,
        product: { ...req.body, id: req.params.id },
        variants: [],
        error: err.message
      });
    }
  }

  static async handleUpdateStock(req, res) {
    const { productId, newStock } = req.body;
    try {
      const shop = await ShopModel.findBySellerId(req.session.user.id);
      const qty = parseInt(newStock, 10);
      if (isNaN(qty) || qty < 0) throw new Error('Stock quantity cannot be negative.');

      await ProductModel.updateStock(productId, shop.id, qty);
      await AuditModel.log({
        userId: req.session.user.id,
        action: 'SELLER_STOCK_ADJUSTED',
        entityType: 'product',
        entityId: productId,
        details: { newStock: qty }
      });

      res.redirect('/seller/products?success=Stock+updated+successfully.');
    } catch (err) {
      res.redirect(`/seller/products?error=${encodeURIComponent(err.message)}`);
    }
  }

  static async handleDeleteProduct(req, res) {
    try {
      const shop = await ShopModel.findBySellerId(req.session.user.id);
      await ProductModel.delete(req.params.id, shop.id);
      res.redirect('/seller/products?success=Product+removed.');
    } catch (err) {
      res.redirect(`/seller/products?error=${encodeURIComponent(err.message)}`);
    }
  }

  /**
   * Seller Orders Management (FR-14, FR-15)
   */
  static async renderOrders(req, res) {
    try {
      const shop = await ShopModel.findBySellerId(req.session.user.id);
      if (!shop) return res.redirect('/seller/shop/setup');

      const statusFilter = req.query.status || null;
      const orders = await OrderModel.getSellerOrders(shop.id, statusFilter);

      res.render('seller/orders', {
        title: 'Manage Incoming Orders',
        shop,
        orders,
        statusFilter,
        success: req.query.success || null,
        error: req.query.error || null
      });
    } catch (err) {
      res.redirect('/seller/dashboard');
    }
  }

  static async renderOrderDetails(req, res) {
    try {
      const shop = await ShopModel.findBySellerId(req.session.user.id);
      const order = await OrderModel.findById(req.params.id);

      if (!order || order.shop_id !== shop.id) {
        return res.status(404).render('partials/error-page', {
          title: 'Order Not Found',
          statusCode: 404,
          message: 'This order does not belong to your store.'
        });
      }

      res.render('seller/order-details', {
        title: `Manage Order #${order.order_number}`,
        order,
        shop,
        success: req.query.success || null,
        error: req.query.error || null
      });
    } catch (err) {
      res.redirect('/seller/orders');
    }
  }

  static async handleConfirmOrder(req, res) {
    try {
      await OrderService.confirmOrder(req.params.id, req.session.user.id);
      res.redirect(`/seller/orders/${req.params.id}?success=Order+confirmed+successfully.`);
    } catch (err) {
      res.redirect(`/seller/orders/${req.params.id}?error=${encodeURIComponent(err.message)}`);
    }
  }

  static async handleRejectOrder(req, res) {
    const { reason } = req.body;
    try {
      await OrderService.rejectOrder(req.params.id, req.session.user.id, reason);
      res.redirect(`/seller/orders/${req.params.id}?success=Order+rejected+and+stock+restored.`);
    } catch (err) {
      res.redirect(`/seller/orders/${req.params.id}?error=${encodeURIComponent(err.message)}`);
    }
  }

  static async handlePackOrder(req, res) {
    try {
      await OrderService.packOrder(req.params.id, req.session.user.id);
      res.redirect(`/seller/orders/${req.params.id}?success=Order+marked+as+packed.`);
    } catch (err) {
      res.redirect(`/seller/orders/${req.params.id}?error=${encodeURIComponent(err.message)}`);
    }
  }

  static async handleShipOrder(req, res) {
    try {
      await OrderService.shipOrder(req.params.id, req.session.user.id);
      res.redirect(`/seller/orders/${req.params.id}?success=Order+marked+as+shipped.`);
    } catch (err) {
      res.redirect(`/seller/orders/${req.params.id}?error=${encodeURIComponent(err.message)}`);
    }
  }

  static async handleDeliverOrder(req, res) {
    try {
      await OrderService.deliverOrder(req.params.id, req.session.user.id);
      res.redirect(`/seller/orders/${req.params.id}?success=Order+marked+as+delivered.`);
    } catch (err) {
      res.redirect(`/seller/orders/${req.params.id}?error=${encodeURIComponent(err.message)}`);
    }
  }

  static async handleFailDelivery(req, res) {
    try {
      await OrderService.failDelivery(req.params.id, req.session.user.id, req.body.reason);
      res.redirect(`/seller/orders/${req.params.id}?success=Failed+delivery+recorded+and+stock+restored.`);
    } catch (err) {
      res.redirect(`/seller/orders/${req.params.id}?error=${encodeURIComponent(err.message)}`);
    }
  }

  /** Blocks a seller from acting on another shop's order */
  static async requireOwnOrder(req, res, next) {
    try {
      const shop = await ShopModel.findBySellerId(req.session.user.id);
      const order = await OrderModel.findById(req.params.id);
      if (!shop || !order || order.shop_id !== shop.id) {
        return res.status(404).render('partials/error-page', {
          title: 'Order Not Found',
          statusCode: 404,
          message: 'This order does not belong to your store.'
        });
      }
      next();
    } catch (err) {
      next(err);
    }
  }

  /**
   * Shop Reviews (FR-33)
   */
  static async renderReviews(req, res) {
    try {
      const shop = await ShopModel.findBySellerId(req.session.user.id);
      const reviews = await ReviewModel.getShopReviews(shop.id);

      res.render('seller/reviews', {
        title: 'Customer Reviews & Ratings',
        shop,
        reviews,
        success: req.query.success || null
      });
    } catch (err) {
      res.redirect('/seller/dashboard');
    }
  }

  static async handleReplyReview(req, res) {
    const { reviewId, replyText } = req.body;
    try {
      const shop = await ShopModel.findBySellerId(req.session.user.id);
      await ReviewModel.addSellerReply(reviewId, shop.id, replyText);
      res.redirect('/seller/reviews?success=Reply+posted+successfully.');
    } catch (err) {
      res.redirect('/seller/reviews');
    }
  }

  /**
   * Sales & Commission Report (FR-16)
   */
  static async renderSalesReports(req, res) {
    try {
      const shop = await ShopModel.findBySellerId(req.session.user.id);
      const orders = await OrderModel.getSellerOrders(shop.id);
      const deliveredOrders = orders.filter(o => o.status === ORDER_STATUS.DELIVERED);

      let grossSales = 0;
      let totalCommission = 0;
      deliveredOrders.forEach(o => {
        const sub = parseFloat(o.item_total);
        grossSales += sub;
        totalCommission += sub * 0.05; // 5% platform commission
      });

      const netEarnings = grossSales - totalCommission;

      res.render('seller/reports', {
        title: 'Sales & Payout Reports',
        shop,
        deliveredOrders,
        grossSales: grossSales.toFixed(2),
        totalCommission: totalCommission.toFixed(2),
        netEarnings: netEarnings.toFixed(2)
      });
    } catch (err) {
      res.redirect('/seller/dashboard');
    }
  }

  /**
   * Seller Payouts & Settlement Dashboard (FR-51, FR-52, BR-17, BR-18)
   */
  static async renderPayouts(req, res) {
    try {
      const shop = await ShopModel.findBySellerId(req.session.user.id);
      if (!shop) return res.redirect('/seller/shop/setup');

      const overview = await PayoutService.getSellerPayoutOverview(shop.id);

      res.render('seller/payouts', {
        title: 'Settlement Statements & Payouts',
        shop,
        payouts: overview.payouts,
        eligibleOrders: overview.eligibleOrders,
        totalPaidOut: overview.totalPaidOut,
        pendingApprovalAmount: overview.pendingApprovalAmount,
        unbilledEligibleAmount: overview.unbilledEligibleAmount,
        success: req.query.success || null,
        error: req.query.error || null
      });
    } catch (err) {
      console.error('Seller payouts render error:', err);
      res.redirect('/seller/dashboard');
    }
  }

  /**
   * Generate Payout Statement (FR-52, BR-18)
   */
  static async handleGeneratePayout(req, res) {
    try {
      const shop = await ShopModel.findBySellerId(req.session.user.id);
      if (!shop) return res.redirect('/seller/shop/setup');

      const result = await PayoutService.generatePayoutStatement(shop.id);
      res.redirect(`/seller/payouts?success=Payout+statement+%23STMT-${result.payoutId}+generated+successfully+for+${result.ordersCount}+cleared+orders.`);
    } catch (err) {
      res.redirect(`/seller/payouts?error=${encodeURIComponent(err.message)}`);
    }
  }

  /**
   * Seller Download Order PDF Invoice (FR-54)
   */
  static async handleDownloadInvoice(req, res) {
    try {
      const shop = await ShopModel.findBySellerId(req.session.user.id);
      const order = await OrderModel.findById(req.params.id);
      if (!order || !shop || order.shop_id !== shop.id) {
        return res.status(404).render('partials/error-page', {
          title: 'Invoice Not Found',
          statusCode: 404,
          message: 'The requested order invoice could not be found for your shop.'
        });
      }
      InvoicePdfGenerator.generateInvoiceStream(order, res);
    } catch (err) {
      console.error('Invoice stream error:', err);
      res.status(500).send('Unable to generate invoice.');
    }
  }

  /**
   * Bulk CSV Products Upload & Export (FR-60, FR-67)
   */
  static async renderBulkProducts(req, res) {
    try {
      const shop = await ShopModel.findBySellerId(req.session.user.id);
      if (!shop) return res.redirect('/seller/shop/setup');
      res.render('seller/bulk-products', {
        title: 'Bulk Products CSV Import',
        shop,
        importResults: null
      });
    } catch (err) {
      res.redirect('/seller/products');
    }
  }

  static async handleDownloadTemplate(req, res) {
    const CsvProductService = require('../services/CsvProductService');
    const csv = CsvProductService.getSampleTemplate();
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename="shopping_wopping_products_template.csv"');
    res.send(csv);
  }

  static async handleBulkUpload(req, res) {
    const CsvProductService = require('../services/CsvProductService');
    try {
      const shop = await ShopModel.findBySellerId(req.session.user.id);
      if (!shop || shop.approval_status !== 'approved') {
        throw new Error('Your shop must be approved before importing products.');
      }

      if (!req.file || !req.file.buffer) {
        throw new Error('Please select a valid CSV file to upload.');
      }

      const csvText = req.file.buffer.toString('utf8');
      const results = await CsvProductService.importProducts(shop.id, csvText);

      res.render('seller/bulk-products', {
        title: 'Bulk Products CSV Import',
        shop,
        importResults: results
      });
    } catch (err) {
      const shop = await ShopModel.findBySellerId(req.session.user.id);
      res.render('seller/bulk-products', {
        title: 'Bulk Products CSV Import',
        shop,
        importResults: {
          importedCount: 0,
          failedCount: 1,
          errors: [{ rowNumber: 1, productName: 'Upload Error', errors: [err.message] }]
        }
      });
    }
  }

  static async handleExportProducts(req, res) {
    const CsvProductService = require('../services/CsvProductService');
    try {
      const shop = await ShopModel.findBySellerId(req.session.user.id);
      if (!shop) return res.redirect('/seller/dashboard');

      const csv = await CsvProductService.exportProducts(shop.id);
      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', `attachment; filename="${shop.slug}_catalog_export.csv"`);
      res.send(csv);
    } catch (err) {
      res.redirect('/seller/products');
    }
  }

  /**
   * Product Variants Management (FR-59)
   */
  static async handleAddVariant(req, res) {
    const ProductVariantModel = require('../models/ProductVariantModel');
    const { variant_name, sku, price, stock_qty } = req.body;
    const productId = req.params.id;

    try {
      await ProductVariantModel.create({
        productId,
        variantName: variant_name.trim(),
        sku: sku.trim(),
        price: parseFloat(price),
        stockQty: parseInt(stock_qty || 0, 10)
      });
      res.redirect(`/seller/products/${productId}/edit?variant_added=1`);
    } catch (err) {
      res.redirect(`/seller/products/${productId}/edit?error=${encodeURIComponent(err.message)}`);
    }
  }

  static async handleDeleteVariant(req, res) {
    const ProductVariantModel = require('../models/ProductVariantModel');
    try {
      const variant = await ProductVariantModel.findById(req.params.id);
      if (variant) {
        await ProductVariantModel.delete(variant.id, variant.product_id);
        return res.redirect(`/seller/products/${variant.product_id}/edit?variant_deleted=1`);
      }
      res.redirect('/seller/products');
    } catch (err) {
      res.redirect('/seller/products');
    }
  }
}

module.exports = SellerController;
