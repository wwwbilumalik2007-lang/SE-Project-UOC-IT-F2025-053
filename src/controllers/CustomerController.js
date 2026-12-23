/**
 * Customer Controller
 * Catalog browsing, persistent cart, transactional checkout, order tracking, returns, reviews
 */

const ProductModel = require('../models/ProductModel');
const CategoryModel = require('../models/CategoryModel');
const ShopModel = require('../models/ShopModel');
const CartModel = require('../models/CartModel');
const OrderModel = require('../models/OrderModel');
const ReturnModel = require('../models/ReturnModel');
const ReviewModel = require('../models/ReviewModel');
const UserModel = require('../models/UserModel');
const SettingModel = require('../models/SettingModel');
const OrderService = require('../services/OrderService');
const InvoicePdfGenerator = require('../adapters/pdf/InvoicePdfGenerator');
const { LIMITS, ORDER_STATUS } = require('../../config/constants');
const SalesService = require('../services/SalesService');

class CustomerController {
  /**
   * Browse and search catalog (FR-2, FR-3)
   */
  static async renderCatalog(req, res) {
    try {
      const { q, category, shop, min_price, max_price, in_stock, on_sale, sort, simulate_sale } = req.query;

      const saleInfo = await SalesService.getSaleInfo(new Date(), simulate_sale === '1');

      const [rawProducts, categories, shops] = await Promise.all([
        ProductModel.searchCatalog({
          keyword: q,
          categoryId: category,
          shopId: shop,
          minPrice: min_price,
          maxPrice: max_price,
          inStockOnly: in_stock === '1',
          onSaleOnly: on_sale === '1' && saleInfo.hasActiveSale,
          sort: sort || 'newest'
        }),
        CategoryModel.getAll(true),
        ShopModel.getApprovedShops()
      ]);

      // Only apply sale discounts if an actual sale event is active right now
      const products = rawProducts.map(p => {
        const hasSale = Boolean(saleInfo.hasActiveSale && p.sale_price && parseFloat(p.sale_price) < parseFloat(p.price));
        return {
          ...p,
          has_active_sale: hasSale,
          active_sale_price: hasSale ? p.sale_price : null,
          display_price: hasSale ? p.sale_price : p.price
        };
      });

      let wishlistIds = [];
      if (req.session.user && req.session.user.role === 'customer') {
        const WishlistModel = require('../models/WishlistModel');
        wishlistIds = await WishlistModel.getProductIds(req.session.user.id);
      }

      res.render('customer/catalog', {
        title: 'Shopping Wopping — Online Superstore & Catalog',
        wishlistIds,
        products,
        categories,
        shops,
        saleInfo,
        filters: { q, category, shop, min_price, max_price, in_stock, on_sale, sort }
      });
    } catch (err) {
      console.error('Catalog error:', err);
      res.render('customer/catalog', {
        title: 'Browse Products',
        products: [],
        categories: [],
        shops: [],
        filters: {},
        error: 'Unable to load products at this moment.'
      });
    }
  }

  /**
   * View Product Details (FR-3, FR-34, FR-57, FR-59, FR-61)
   */
  static async renderProduct(req, res) {
    try {
      let product = null;
      if (/^\d+$/.test(req.params.id)) {
        product = await ProductModel.findById(req.params.id);
      }
      if (!product) {
        product = await ProductModel.findBySlug(req.params.id);
      }
      if (!product) {
        return res.status(404).render('partials/error-page', {
          title: 'Product Not Found',
          statusCode: 404,
          message: 'The requested product listing could not be found.'
        });
      }

      const ProductVariantModel = require('../models/ProductVariantModel');
      const WishlistModel = require('../models/WishlistModel');

      const customerId = req.session.user ? req.session.user.id : null;
      const saleInfo = await SalesService.getSaleInfo(new Date(), req.query.simulate_sale === '1');
      const hasSale = Boolean(saleInfo.hasActiveSale && product.sale_price && parseFloat(product.sale_price) < parseFloat(product.price));
      product.has_active_sale = hasSale;
      product.active_sale_price = hasSale ? product.sale_price : null;
      product.display_price = hasSale ? product.sale_price : product.price;

      const rsort = ['relevance', 'newest', 'highest', 'lowest'].includes(req.query.rsort) ? req.query.rsort : 'relevance';
      const rstar = parseInt(req.query.rstar, 10) >= 1 && parseInt(req.query.rstar, 10) <= 5 ? parseInt(req.query.rstar, 10) : null;
      const rphotos = req.query.rphotos === '1';

      const [reviews, reviewSummary, variants, isInWishlist, reviewState] = await Promise.all([
        ReviewModel.getProductReviews(product.id, { sort: rsort, star: rstar, photosOnly: rphotos, userId: customerId }),
        ReviewModel.getRatingSummary(product.id),
        ProductVariantModel.getByProductId(product.id),
        WishlistModel.isInWishlist(customerId, product.id),
        ReviewModel.getReviewState(customerId, product.id, req.session.user ? req.session.user.role : null)
      ]);

      res.render('customer/product-details', {
        title: `${product.name} — ${product.shop_name}`,
        product,
        reviews,
        reviewSummary,
        reviewState,
        reviewFilters: { sort: rsort, star: rstar, photos: rphotos },
        reviewFlash: {
          success: req.query.review_success === '1',
          error: req.query.review_error || null
        },
        variants: variants || [],
        isInWishlist,
        reviewEligible: reviewState.state === 'can_review' ? reviewState : null,
        saleInfo,
        user: req.session.user || null
      });
    } catch (err) {
      console.error('Product details error:', err);
      res.status(500).redirect('/catalog');
    }
  }

  /**
   * View Cart (FR-4)
   */
  static async renderCart(req, res) {
    if (!req.session.user) {
      return res.redirect('/auth/login?redirect=/cart');
    }

    try {
      const cartData = await CartModel.getCartItems(req.session.user.id);
      const baseDeliveryFee = await SettingModel.getBaseDeliveryFee();
      const grandTotal = cartData.items.length ? (cartData.subtotal + baseDeliveryFee).toFixed(2) : '0.00';

      res.render('customer/cart', {
        title: 'Your Shopping Cart',
        cart: cartData,
        baseDeliveryFee,
        grandTotal,
        error: req.query.error || null
      });
    } catch (err) {
      console.error('Cart render error:', err);
      res.status(500).redirect('/catalog');
    }
  }

  /**
   * Add Item to Cart (FR-4)
   */
  static async addToCart(req, res) {
    if (!req.session.user) {
      return res.redirect('/auth/login?redirect=/catalog');
    }

    const { productId, quantity } = req.body;
    try {
      const qty = parseInt(quantity || '1', 10);
      if (isNaN(qty) || qty < 1) {
        throw new Error('Please enter a valid quantity.');
      }

      // Check product and stock
      const product = await ProductModel.findById(productId);
      if (!product || !product.is_active) {
        throw new Error('Item is currently unavailable.');
      }
      if (product.stock_qty < qty) {
        throw new Error(`Only ${product.stock_qty} unit(s) available in stock.`);
      }

      await CartModel.addItem(req.session.user.id, productId, qty);
      // The round "+" button calls this in the background and stays on the page
      if (req.xhr) {
        return res.json({ success: true, cartCount: await CartModel.getCount(req.session.user.id) });
      }
      if (req.body.buyNow === '1') {
        return res.redirect('/checkout');
      }
      res.redirect('/cart');
    } catch (err) {
      if (req.xhr) return res.status(400).json({ success: false, error: err.message });
      res.redirect(`/catalog?error=${encodeURIComponent(err.message)}`);
    }
  }

  /**
   * Update Cart Item Quantity (FR-4)
   */
  static async updateCartItem(req, res) {
    if (!req.session.user) return res.redirect('/auth/login');
    const { itemId, quantity } = req.body;
    try {
      const qty = parseInt(quantity, 10);
      await CartModel.updateItemQuantity(req.session.user.id, itemId, isNaN(qty) ? 1 : qty);
      res.redirect('/cart');
    } catch (err) {
      res.redirect(`/cart?error=${encodeURIComponent(err.message)}`);
    }
  }

  /**
   * Remove Item from Cart (FR-4)
   */
  static async removeCartItem(req, res) {
    if (!req.session.user) return res.redirect('/auth/login');
    try {
      await CartModel.removeItem(req.session.user.id, req.params.itemId);
      res.redirect('/cart');
    } catch (err) {
      res.redirect('/cart');
    }
  }

  /**
   * Checkout Page (FR-5, FR-6, FR-42, BR-3)
   */
  static async renderCheckout(req, res) {
    if (!req.session.user) return res.redirect('/auth/login?redirect=/checkout');

    try {
      const cartData = await CartModel.getCartItems(req.session.user.id);
      if (!cartData.items.length) {
        return res.redirect('/cart');
      }

      if (cartData.hasOutOfStock) {
        return res.redirect('/cart?error=Some+items+in+your+cart+exceed+available+stock.+Please+adjust+quantities.');
      }

      const addresses = await UserModel.getAddresses(req.session.user.id);
      const baseDeliveryFee = await SettingModel.getBaseDeliveryFee();
      const codLimit = await SettingModel.getCodLimit();
      const grandTotal = (cartData.subtotal + baseDeliveryFee).toFixed(2);

      // Phase 2 & 3: Active payment methods, Store wallet, Loyalty, Delivery Zones
      const { getActivePaymentMethods } = require('../adapters/payment');
      const WalletService = require('../services/WalletService');
      const LoyaltyService = require('../services/LoyaltyService');
      const { query } = require('../../config/database');

      const [activePaymentMethods, wallet, user, loyaltyAccount, deliveryZones] = await Promise.all([
        getActivePaymentMethods(),
        WalletService.getWallet(req.session.user.id),
        UserModel.findById(req.session.user.id),
        LoyaltyService.getAccount(req.session.user.id),
        query('SELECT * FROM delivery_zones WHERE is_active = 1 ORDER BY id ASC')
      ]);

      res.render('customer/checkout', {
        title: 'Checkout — Secure Marketplace Order',
        cart: cartData,
        addresses,
        baseDeliveryFee,
        codLimit,
        grandTotal,
        activePaymentMethods,
        walletBalance: wallet ? parseFloat(wallet.balance).toFixed(2) : '0.00',
        loyaltyBalance: loyaltyAccount ? parseInt(loyaltyAccount.points_balance, 10) : 0,
        deliveryZones: deliveryZones || [],
        user,
        error: req.query.error || null
      });
    } catch (err) {
      console.error('Checkout error:', err);
      res.redirect('/cart');
    }
  }

  /**
   * Place Order with Transactional Concurrency Check (FR-5, FR-6, NFR-7, BR-1, BR-2)
   */
  static async handlePlaceOrder(req, res) {
    if (!req.session.user) return res.redirect('/auth/login');

    const {
      address_option,
      saved_address_id,
      recipient_name,
      recipient_phone,
      shipping_address,
      shipping_city,
      delivery_notes,
      save_address,
      coupon_code,
      loyalty_points,
      delivery_zone_id,
      delivery_option,
      delivery_time_slot
    } = req.body;

    try {
      let finalShipping = {
        recipient_name,
        recipient_phone,
        shipping_address,
        shipping_city: shipping_city || 'Chakwal',
        delivery_notes
      };

      // If user selected a saved address
      if (address_option === 'saved' && saved_address_id) {
        const addresses = await UserModel.getAddresses(req.session.user.id);
        const selected = addresses.find(a => a.id === parseInt(saved_address_id, 10));
        if (selected) {
          finalShipping.recipient_name = selected.recipient_name;
          finalShipping.recipient_phone = selected.phone;
          finalShipping.shipping_address = selected.address_line;
          finalShipping.shipping_city = selected.city;
        } else {
          throw new Error('Selected saved address not found.');
        }
      } else {
        // User is inputting delivery address
        if (!recipient_name || !recipient_name.trim()) {
          throw new Error('Please enter the recipient full name.');
        }
        if (!recipient_phone || !recipient_phone.trim()) {
          throw new Error('Please enter the recipient phone number (03**-*******).');
        }
        if (!shipping_address || shipping_address.trim().length < 8) {
          throw new Error('Please write your whole delivery address (House #, Street #, Mohallah / Sector) so the seller can deliver your package.');
        }
        if (!shipping_city || !shipping_city.trim()) {
          throw new Error('Please enter your delivery city or district in Pakistan.');
        }

        if (save_address === '1') {
          // Save new address to profile
          await UserModel.addAddress(req.session.user.id, {
            recipient_name: recipient_name.trim(),
            phone: recipient_phone.trim(),
            address_line: shipping_address.trim(),
            city: shipping_city.trim(),
            is_default: 1
          });
        }
      }

      const paymentMethod = req.body.payment_method || 'cod';

      const orderResult = await OrderService.placeOrder({
        customerId: req.session.user.id,
        shippingDetails: finalShipping,
        paymentMethod,
        ipAddress: req.ip,
        couponCode: coupon_code,
        loyaltyPoints: loyalty_points ? parseInt(loyalty_points, 10) : 0,
        deliveryZoneId: delivery_zone_id ? parseInt(delivery_zone_id, 10) : null,
        deliveryOption: delivery_option || 'standard',
        deliveryTimeSlot: delivery_time_slot || null
      });

      if (orderResult.requiresRedirect && orderResult.redirectUrl) {
        return res.redirect(orderResult.redirectUrl);
      }

      res.redirect(`/customer/orders/${orderResult.orderId}?confirmed=1`);
    } catch (err) {
      console.error('Place order failed:', err.message);
      res.redirect(`/checkout?error=${encodeURIComponent(err.message)}`);
    }
  }

  /**
   * Customer Orders History (FR-7)
   */
  static async renderOrders(req, res) {
    if (!req.session.user) return res.redirect('/auth/login');

    try {
      const orders = await OrderModel.getCustomerOrders(req.session.user.id);
      res.render('customer/orders', {
        title: 'My Orders History',
        orders,
        success: req.query.cancelled ? 'Order was cancelled successfully and stock was restored.' : null
      });
    } catch (err) {
      console.error('Order history error:', err);
      res.redirect('/catalog');
    }
  }

  /**
   * Order Details & Live Tracking & Electronic Receipt (FR-7, FR-8, FR-38)
   */
  static async renderOrderDetails(req, res) {
    if (!req.session.user) return res.redirect('/auth/login');

    try {
      const order = await OrderModel.findById(req.params.id);
      if (!order || order.customer_id !== req.session.user.id) {
        return res.status(404).render('partials/error-page', {
          title: 'Order Not Found',
          statusCode: 404,
          message: 'The requested order could not be located.'
        });
      }

      // Check if eligible for return (delivered within 3 days, FR-31, BR-10)
      let canReturn = false;
      if (order.status === ORDER_STATUS.DELIVERED && order.delivered_at) {
        const deliveredTime = new Date(order.delivered_at).getTime();
        const threeDaysMs = LIMITS.RETURN_WINDOW_DAYS * 24 * 60 * 60 * 1000;
        if (Date.now() - deliveredTime <= threeDaysMs) {
          const existingReturn = await ReturnModel.findByOrderId(order.id);
          if (!existingReturn) canReturn = true;
        }
      }

      // Check if eligible for cancellation (placed or confirmed, FR-30, BR-9)
      const canCancel = order.status === ORDER_STATUS.PLACED || order.status === ORDER_STATUS.CONFIRMED;

      // Check existing return
      const returnRequest = await ReturnModel.findByOrderId(order.id);

      res.render('customer/order-details', {
        title: `Order #${order.order_number}`,
        order,
        canCancel,
        canReturn,
        returnRequest,
        isNewConfirmation: req.query.confirmed === '1',
        error: req.query.error || null,
        success: req.query.success || null
      });
    } catch (err) {
      console.error('Order details error:', err);
      res.redirect('/customer/orders');
    }
  }

  /**
   * Cancel Order (FR-30, BR-9)
   */
  static async handleCancelOrder(req, res) {
    if (!req.session.user) return res.redirect('/auth/login');

    const { orderId, reason } = req.body;
    try {
      const order = await OrderModel.findById(orderId);
      if (!order || order.customer_id !== req.session.user.id) {
        throw new Error('Unauthorized or order not found.');
      }

      await OrderService.cancelOrder(orderId, req.session.user.id, reason || 'Cancelled by customer');
      res.redirect('/customer/orders?cancelled=1');
    } catch (err) {
      res.redirect(`/customer/orders/${orderId}?error=${encodeURIComponent(err.message)}`);
    }
  }

  /**
   * Customer Return Request within 3 days (FR-31, BR-10)
   */
  static async handleReturnRequest(req, res) {
    if (!req.session.user) return res.redirect('/auth/login');

    const { orderId, reason, details } = req.body;
    try {
      const order = await OrderModel.findById(orderId);
      if (!order || order.customer_id !== req.session.user.id) {
        throw new Error('Order not found.');
      }

      if (order.status !== ORDER_STATUS.DELIVERED) {
        throw new Error('Only delivered orders can be returned.');
      }

      const deliveredTime = new Date(order.delivered_at).getTime();
      const threeDaysMs = LIMITS.RETURN_WINDOW_DAYS * 24 * 60 * 60 * 1000;
      if (Date.now() - deliveredTime > threeDaysMs) {
        throw new Error('The 3-day return window for this order has expired.');
      }

      const returnPhotos = req.file ? [`/uploads/${req.file.filename}`] : null;

      await ReturnModel.create({
        order_id: order.id,
        customer_id: req.session.user.id,
        reason,
        details: details || 'Item not as expected',
        returnPhotos
      });

      res.redirect(`/customer/orders/${orderId}?success=Return+request+submitted+for+admin+review.`);
    } catch (err) {
      res.redirect(`/customer/orders/${orderId}?error=${encodeURIComponent(err.message)}`);
    }
  }

  /**
   * Submit Review Post-Delivery (FR-9, BR-4)
   */
  /**
   * Submit Verified Customer Review & Photos (FR-9, FR-61, BR-4, BR-24)
   */
  static async handleAddReview(req, res) {
    if (!req.session.user) return res.redirect('/auth/login');

    const orderId = req.body.orderId || req.body.order_id;
    const productId = req.body.productId || req.body.product_id;
    const rating = parseInt(req.body.rating, 10);
    const comment = String(req.body.comment || '').trim();

    // uploaded photos (up to 3 images)
    const files = [];
    if (Array.isArray(req.files)) files.push(...req.files);
    else if (req.files) Object.values(req.files).forEach(list => files.push(...list));
    if (req.file) files.push(req.file);
    const photos = files.slice(0, 3).map(f => `/uploads/${f.filename}`);

    const back = (qs) => res.redirect(`/products/${productId}?${qs}#reviews`);

    try {
      if (!(rating >= 1 && rating <= 5)) throw new Error('Please choose a rating from 1 to 5 stars.');
      if (comment.length < 3) throw new Error('Please write a short review (at least 3 characters).');
      if (comment.length > 1000) throw new Error('Your review is too long (maximum 1000 characters).');

      // The server decides eligibility (never the form): everyone may review once;
      // buyers with a delivered order are marked as verified purchases.
      const st = await ReviewModel.getReviewState(req.session.user.id, productId, req.session.user.role);
      if (st.state === 'already_reviewed') throw new Error('You have already reviewed this product.');
      if (st.state !== 'can_review') throw new Error('Please log in with a customer account to write a review.');
      if (!st.shop_id) throw new Error('Product not found.');

      await ReviewModel.create({
        order_id: st.order_id,
        product_id: productId,
        shop_id: st.shop_id,
        customer_id: req.session.user.id,
        rating,
        comment,
        photos,
        verified: st.verified
      });

      await ShopModel.recalculateRating(st.shop_id);

      back('review_success=1');
    } catch (err) {
      back('review_error=' + encodeURIComponent(err.message));
    }
  }

  /**
   * "Helpful" vote on a review (toggle). Returns JSON for the page script.
   */
  static async handleToggleHelpful(req, res) {
    try {
      const result = await ReviewModel.toggleHelpful(parseInt(req.params.id, 10), req.session.user.id);
      res.json({ success: true, ...result });
    } catch (err) {
      res.status(400).json({ success: false, message: 'Could not save your vote.' });
    }
  }

  /**
   * Wishlist & Saved Items (FR-57)
   */
  static async renderWishlist(req, res) {
    if (!req.session.user) return res.redirect('/auth/login?redirect=/customer/wishlist');
    try {
      const WishlistModel = require('../models/WishlistModel');
      const items = await WishlistModel.getUserWishlist(req.session.user.id);
      res.render('customer/wishlist', {
        title: 'My Wishlist & Saved Items',
        items,
        success: req.query.success || null
      });
    } catch (err) {
      console.error('Wishlist error:', err);
      res.redirect('/catalog');
    }
  }

  static async handleToggleWishlist(req, res) {
    if (!req.session.user) return res.redirect('/auth/login');
    try {
      const { productId } = req.body;
      const WishlistModel = require('../models/WishlistModel');
      const result = await WishlistModel.toggleWishlist(req.session.user.id, productId);
      if (req.xhr) return res.json({ success: true, added: result.added });
      const referer = req.get('Referer') || '/customer/wishlist';
      res.redirect(referer);
    } catch (err) {
      if (req.xhr) return res.status(400).json({ success: false, error: 'Could not update your wishlist.' });
      res.redirect('/catalog');
    }
  }

  static async handleRemoveWishlist(req, res) {
    if (!req.session.user) return res.redirect('/auth/login');
    try {
      const WishlistModel = require('../models/WishlistModel');
      await WishlistModel.remove(req.session.user.id, req.params.productId);
      res.redirect('/customer/wishlist?success=Item+removed+from+wishlist');
    } catch (err) {
      res.redirect('/customer/wishlist');
    }
  }

  static async handleMoveWishlistToCart(req, res) {
    if (!req.session.user) return res.redirect('/auth/login');
    try {
      const WishlistModel = require('../models/WishlistModel');
      await CartModel.addItem(req.session.user.id, req.params.productId, 1);
      await WishlistModel.remove(req.session.user.id, req.params.productId);
      res.redirect('/cart');
    } catch (err) {
      res.redirect('/customer/wishlist?error=' + encodeURIComponent(err.message));
    }
  }

  static async handleSubscribeAlert(req, res) {
    if (!req.session.user) return res.redirect('/auth/login');
    try {
      const { product_id, alert_type, target_price } = req.body;
      const WishlistModel = require('../models/WishlistModel');
      await WishlistModel.subscribeAlert({
        customerId: req.session.user.id,
        productId: product_id,
        alertType: alert_type || 'back_in_stock',
        targetPrice: target_price ? parseFloat(target_price) : null
      });
      const referer = req.get('Referer') || '/customer/wishlist';
      res.redirect(referer + '?success=Alert+enabled+successfully');
    } catch (err) {
      res.redirect('/catalog');
    }
  }

  static async handleReportReview(req, res) {
    try {
      await ReviewModel.reportReview(req.params.id);
      const referer = req.get('Referer') || '/catalog';
      res.redirect(referer + '?reported=1');
    } catch (err) {
      res.redirect('/catalog');
    }
  }

  /**
   * Manage Profile and Addresses (FR-10)
   */
  static async renderProfile(req, res) {
    if (!req.session.user) return res.redirect('/auth/login');

    try {
      const user = await UserModel.findById(req.session.user.id);
      const addresses = await UserModel.getAddresses(user.id);

      res.render('customer/profile', {
        title: 'My Profile & Addresses',
        user,
        addresses,
        success: req.query.updated ? 'Profile / Address updated successfully.' : null,
        error: req.query.error || null
      });
    } catch (err) {
      res.redirect('/catalog');
    }
  }

  static async handleUpdateProfile(req, res) {
    if (!req.session.user) return res.redirect('/auth/login');
    const { name, phone, language } = req.body;
    try {
      await UserModel.updateProfile(req.session.user.id, { name, phone, language });
      req.session.user.name = name;
      req.session.user.phone = phone;
      req.session.user.language = language;
      res.redirect('/customer/profile?updated=1');
    } catch (err) {
      res.redirect('/customer/profile');
    }
  }

  static async handleAddAddress(req, res) {
    if (!req.session.user) return res.redirect('/auth/login');
    const { recipient_name, phone, address_line, city, landmark, is_default } = req.body;
    try {
      if (!address_line || address_line.trim().length < 8) {
        return res.redirect('/customer/profile?error=' + encodeURIComponent('Please write your whole delivery address (House #, Street, Area/Sector).'));
      }
      if (!city || !city.trim()) {
        return res.redirect('/customer/profile?error=' + encodeURIComponent('Please enter your city/district in Pakistan.'));
      }
      await UserModel.addAddress(req.session.user.id, {
        recipient_name: recipient_name ? recipient_name.trim() : req.session.user.name,
        phone: phone ? phone.trim() : req.session.user.phone,
        address_line: address_line.trim(),
        city: city.trim(),
        landmark: landmark ? landmark.trim() : null,
        is_default: is_default === '1' ? 1 : 0
      });
      res.redirect('/customer/profile?updated=1');
    } catch (err) {
      res.redirect('/customer/profile');
    }
  }

  /**
   * Download Official Order PDF Invoice (FR-54)
   */
  static async handleDownloadInvoice(req, res) {
    if (!req.session.user) return res.redirect('/auth/login');
    try {
      const order = await OrderModel.findById(req.params.id);
      if (!order || order.customer_id !== req.session.user.id) {
        return res.status(404).render('partials/error-page', {
          title: 'Invoice Not Found',
          statusCode: 404,
          message: 'The requested invoice could not be found or you do not have permission to view it.'
        });
      }
      InvoicePdfGenerator.generateInvoiceStream(order, res);
    } catch (err) {
      console.error('Invoice stream error:', err);
      res.status(500).send('Unable to generate invoice.');
    }
  }

  /**
   * GDPR Data Portability Export (FR-78)
   */
  static async handleExportData(req, res) {
    if (!req.session.user) return res.redirect('/auth/login');
    const customerId = req.session.user.id;
    try {
      const UserModel = require('../models/UserModel');
      const WalletService = require('../services/WalletService');
      const LoyaltyService = require('../services/LoyaltyService');
      const WishlistModel = require('../models/WishlistModel');
      const { query } = require('../../config/database');

      const [user, addresses, orders, wallet, loyalty, wishlist, reviews] = await Promise.all([
        UserModel.findById(customerId),
        UserModel.getAddresses(customerId),
        query('SELECT * FROM orders WHERE customer_id = ? ORDER BY placed_at DESC', [customerId]),
        WalletService.getWallet(customerId),
        LoyaltyService.getAccount(customerId),
        WishlistModel.getUserWishlist(customerId),
        query('SELECT * FROM reviews WHERE customer_id = ?', [customerId])
      ]);

      const exportPayload = {
        exported_at: new Date().toISOString(),
        profile: {
          id: user.id,
          name: user.name,
          email: user.email,
          phone: user.phone,
          language: user.language,
          role: user.role,
          created_at: user.created_at
        },
        addresses,
        orders,
        store_wallet: wallet,
        loyalty_account: loyalty,
        wishlist,
        reviews
      };

      res.setHeader('Content-Type', 'application/json');
      res.setHeader('Content-Disposition', `attachment; filename="shopping_wopping_user_${customerId}_data.json"`);
      res.send(JSON.stringify(exportPayload, null, 2));
    } catch (err) {
      console.error('Data export error:', err);
      res.redirect('/customer/profile?error=' + encodeURIComponent(err.message));
    }
  }

  /**
   * Account Deletion with In-Flight Order Guard (FR-78, BR-25)
   */
  static async handleDeleteAccount(req, res) {
    if (!req.session.user) return res.redirect('/auth/login');
    const customerId = req.session.user.id;
    const { query } = require('../../config/database');

    try {
      // BR-25: Guard against deletion if active in-flight orders exist
      const activeOrders = await query(
        `SELECT id, order_number, status FROM orders 
         WHERE customer_id = ? AND status IN ('placed', 'confirmed', 'packed', 'in_transit', 'awaiting_payment')`,
        [customerId]
      );

      if (activeOrders.length > 0) {
        throw new Error(`Cannot delete account: You have ${activeOrders.length} active order(s) in progress. Please wait until fulfillment or cancel them.`);
      }

      // Record deletion request
      await query(
        `INSERT INTO account_deletion_requests (user_id, reason, status, resolved_at)
         VALUES (?, 'Customer requested account closure', 'approved', NOW())`,
        [customerId]
      );

      // Anonymize user data (GDPR Right to be Forgotten)
      await query(
        `UPDATE users 
         SET name = 'Deleted User', 
             email = CONCAT('deleted_', id, '@uocmarketplace.local'), 
             phone = '00000000000', 
             password_hash = 'ACCOUNT_DELETED',
             status = 'deleted',
             two_factor_enabled = 0,
             two_factor_secret = NULL
         WHERE id = ?`,
        [customerId]
      );

      // Destroy session
      req.session.destroy();
      res.redirect('/auth/login?deleted=1');
    } catch (err) {
      res.redirect('/customer/profile?error=' + encodeURIComponent(err.message));
    }
  }
}

module.exports = CustomerController;
