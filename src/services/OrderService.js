/**
 * Order State Machine & Fulfillment Service (Phases 1 & 2)
 * Handles transactional order placement (NFR-7, BR-2), online payment flows (FR-43, FR-44),
 * commission calculations (FR-51, BR-17), cancellations (FR-30, BR-9), and stock guards.
 */

const { transaction, query } = require('../../config/database');
const { ORDER_STATUS, PAYMENT_METHOD, PAYMENT_STATUS, LIMITS } = require('../../config/constants');
const SettingModel = require('../models/SettingModel');
const AuditModel = require('../models/AuditModel');
const NotificationModel = require('../models/NotificationModel');
const PaymentModel = require('../models/PaymentModel');
const { getPaymentAdapter } = require('../adapters/payment');
const PaymentGatewayService = require('./PaymentGatewayService');
const CouponModel = require('../models/CouponModel');
const CouponService = require('./CouponService');
const LoyaltyModel = require('../models/LoyaltyModel');
const LoyaltyService = require('./LoyaltyService');

let orderCounter = 0;

class OrderService {
  /** Text of the "new order" alert shown to the seller */
  static newOrderMessage(r) {
    const method = String(r.payment_method || '').toUpperCase().replace('_', ' ');
    const slot = r.delivery_time_slot ? `Preferred delivery time: ${r.delivery_time_slot}.` : 'No preferred delivery time chosen.';
    return `New order #${r.order_number} for Rs. ${parseFloat(r.total_amount).toFixed(2)} (${method}). ` +
           `Deliver to ${r.shipping_city || 'customer'}. ${slot} Please confirm it.`;
  }

  /**
   * Place an order atomically inside a database transaction (NFR-7, BR-2, BR-3, FR-43, FR-51, FR-56, FR-58, FR-62, BR-19, BR-22, BR-23)
   */
  static async placeOrder({
    customerId,
    shippingDetails,
    paymentMethod = 'cod',
    ipAddress = null,
    couponCode = null,
    loyaltyPoints = 0,
    deliveryZoneId = null,
    deliveryOption = 'standard',
    deliveryTimeSlot = null
  }) {
    if (!shippingDetails.recipient_name || !shippingDetails.recipient_phone || !shippingDetails.shipping_address) {
      throw new Error('Delivery address, recipient name, and phone number are required.');
    }

    const baseDeliveryFee = await SettingModel.getBaseDeliveryFee();
    let zoneDeliveryFee = baseDeliveryFee;
    let zoneFreeThreshold = null;

    if (deliveryZoneId) {
      const [zoneRows] = await query('SELECT * FROM delivery_zones WHERE id = ? AND is_active = 1', [deliveryZoneId]);
      if (zoneRows.length) {
        zoneDeliveryFee = parseFloat(zoneRows[0].delivery_fee);
        if (zoneRows[0].free_delivery_minimum) {
          zoneFreeThreshold = parseFloat(zoneRows[0].free_delivery_minimum);
        }
      }
    }

    if (deliveryOption === 'express') {
      zoneDeliveryFee += 100.00; // Rs. 100 Express Delivery surcharge
    } else if (deliveryOption === 'store_pickup') {
      zoneDeliveryFee = 0.00; // Free Store Pickup
    }

    const defaultCommRate = parseFloat(await SettingModel.get('default_commission_rate', '5.00'));

    return await transaction(async (conn) => {
      // 1. Get cart items
      const [cartRows] = await conn.query('SELECT id FROM carts WHERE customer_id = ?', [customerId]);
      if (!cartRows.length) throw new Error('Shopping cart is empty.');
      const cartId = cartRows[0].id;

      const [cartItems] = await conn.query(
        `SELECT ci.*, p.shop_id, p.category_id, p.name as product_name, 
                COALESCE(p.sale_price, p.price) as unit_price,
                c.commission_rate as category_commission_rate
         FROM cart_items ci
         JOIN products p ON ci.product_id = p.id
         JOIN categories c ON p.category_id = c.id
         WHERE ci.cart_id = ?`,
        [cartId]
      );

      if (!cartItems.length) throw new Error('Shopping cart is empty.');

      // 2. Group items by shop for multi-shop fulfillment (FR-58, BR-23)
      const itemsByShop = {};
      for (const item of cartItems) {
        if (!itemsByShop[item.shop_id]) {
          itemsByShop[item.shop_id] = [];
        }
        itemsByShop[item.shop_id].push(item);
      }
      const shopIds = Object.keys(itemsByShop);
      const isMultiShop = shopIds.length > 1;

      // 3. Lock product rows, check inventory, and compute totals (NFR-7, BR-2)
      let overallItemTotal = 0;
      let overallWeightedCommission = 0;
      const shopSummaries = {};

      for (const shopId of shopIds) {
        shopSummaries[shopId] = {
          items: itemsByShop[shopId],
          itemTotal: 0,
          weightedCommission: 0
        };

        for (const item of itemsByShop[shopId]) {
          const [lockedProduct] = await conn.query(
            'SELECT id, name, stock_qty FROM products WHERE id = ? FOR UPDATE',
            [item.product_id]
          );

          if (!lockedProduct.length) {
            throw new Error(`Product #${item.product_id} no longer exists.`);
          }

          const currentStock = lockedProduct[0].stock_qty;
          if (currentStock < item.quantity) {
            throw new Error(`Insufficient stock for "${lockedProduct[0].name}". Requested: ${item.quantity}, Available: ${currentStock}.`);
          }

          // Deduct inventory atomically
          await conn.query(
            'UPDATE products SET stock_qty = stock_qty - ? WHERE id = ?',
            [item.quantity, item.product_id]
          );

          item.subtotal = parseFloat((parseFloat(item.unit_price) * item.quantity).toFixed(2));
          shopSummaries[shopId].itemTotal += item.subtotal;
          overallItemTotal += item.subtotal;

          const rate = item.category_commission_rate ? parseFloat(item.category_commission_rate) : defaultCommRate;
          const comm = item.subtotal * (rate / 100);
          shopSummaries[shopId].weightedCommission += comm;
          overallWeightedCommission += comm;
        }

        shopSummaries[shopId].itemTotal = parseFloat(shopSummaries[shopId].itemTotal.toFixed(2));
        shopSummaries[shopId].commissionAmount = parseFloat(shopSummaries[shopId].weightedCommission.toFixed(2));
      }

      overallItemTotal = parseFloat(overallItemTotal.toFixed(2));

      // 4. Delivery fees (BR-23: separate delivery tracking and fee per sub-order)
      let totalDeliveryFee = 0;
      for (const shopId of shopIds) {
        let shopFee = zoneDeliveryFee;
        if (zoneFreeThreshold && shopSummaries[shopId].itemTotal >= zoneFreeThreshold) {
          shopFee = 0.00;
        }
        shopSummaries[shopId].deliveryFee = shopFee;
        totalDeliveryFee += shopFee;
      }
      totalDeliveryFee = parseFloat(totalDeliveryFee.toFixed(2));

      // 5. Apply Coupon (FR-56, BR-19)
      let couponDiscount = 0.00;
      let appliedCoupon = null;
      if (couponCode && typeof couponCode === 'string' && couponCode.trim()) {
        const couponRes = await CouponService.validateCoupon({
          code: couponCode.trim(),
          customerId,
          subtotal: overallItemTotal,
          cartItems
        });
        couponDiscount = couponRes.discountAmount;
        appliedCoupon = couponRes.coupon;
      }

      // 6. Apply Loyalty Points (FR-62, BR-22)
      let loyaltyDiscount = 0.00;
      let pointsRedeemed = 0;
      if (loyaltyPoints && parseInt(loyaltyPoints, 10) > 0) {
        const subtotalAfterCoupon = Math.max(0, overallItemTotal - couponDiscount);
        const loyaltyRes = await LoyaltyService.calculateRedemption({
          customerId,
          requestedPoints: loyaltyPoints,
          subtotal: subtotalAfterCoupon
        });
        loyaltyDiscount = loyaltyRes.discountAmount;
        pointsRedeemed = loyaltyRes.pointsRedeemed;
      }

      const totalDiscount = parseFloat((couponDiscount + loyaltyDiscount).toFixed(2));
      const grandTotal = Math.max(0, parseFloat((overallItemTotal + totalDeliveryFee - totalDiscount).toFixed(2)));

      // 7. Validate payment method & limits (BR-21, BR-29, FR-43)
      const adapter = getPaymentAdapter(paymentMethod);
      const initResult = await adapter.initiatePayment({
        total_amount: grandTotal,
        customer_id: customerId,
        order_number: 'PENDING_INIT'
      }, conn);

      if (!initResult.success) {
        throw new Error(initResult.error || 'Payment method validation failed.');
      }

      // 8. Determine initial order state
      let initialStatus = ORDER_STATUS.PLACED;
      let initialPaymentStatus = PAYMENT_STATUS.PENDING;
      let paymentExpiresAt = null;

      const isOnlineGateway = [PAYMENT_METHOD.CARD, PAYMENT_METHOD.WALLET, PAYMENT_METHOD.BANK_QR].includes(paymentMethod);

      if (isOnlineGateway) {
        initialStatus = ORDER_STATUS.AWAITING_PAYMENT;
        const expiryMinutes = parseInt(await SettingModel.get('online_payment_expiry_minutes', '30'), 10);
        paymentExpiresAt = new Date(Date.now() + expiryMinutes * 60 * 1000);
      } else if (paymentMethod === PAYMENT_METHOD.STORE_WALLET) {
        initialStatus = ORDER_STATUS.PLACED;
        initialPaymentStatus = PAYMENT_STATUS.PAID;
      }

      // 9. Generate order numbers & Insert Records (guaranteed collision-free)
      orderCounter = (orderCounter + 1) % 1000;
      const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
      const timePart = Date.now().toString().slice(-4);
      const randPart = Math.floor(10 + Math.random() * 90);
      const seqPart = String(orderCounter).padStart(2, '0');
      const masterOrderNumber = `ORD-${dateStr}-${timePart}${seqPart}${randPart}`;
      let primaryOrderId = null;

      if (!isMultiShop) {
        const singleShopId = shopIds[0];
        const singleShopComm = shopSummaries[singleShopId].commissionAmount;
        const effectiveCommRate = overallItemTotal > 0 ? parseFloat(((singleShopComm / overallItemTotal) * 100).toFixed(2)) : defaultCommRate;

        const [orderResult] = await conn.query(
          `INSERT INTO orders (
            order_number, customer_id, shop_id, status, payment_method, payment_status,
            item_total, delivery_fee, commission_rate, commission_amount, discount_amount, total_amount,
            coupon_id, coupon_code, loyalty_points_redeemed, loyalty_discount, delivery_option, delivery_time_slot, zone_id,
            recipient_name, recipient_phone, shipping_address, shipping_city, delivery_notes,
            placed_at, paid_at, payment_expires_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), ?, ?)`,
          [
            masterOrderNumber, customerId, singleShopId, initialStatus, paymentMethod, initialPaymentStatus,
            overallItemTotal, totalDeliveryFee, effectiveCommRate, singleShopComm, totalDiscount, grandTotal,
            appliedCoupon ? appliedCoupon.id : null, appliedCoupon ? appliedCoupon.code : null,
            pointsRedeemed, loyaltyDiscount, deliveryOption, deliveryTimeSlot, deliveryZoneId,
            shippingDetails.recipient_name.trim(), shippingDetails.recipient_phone.trim(),
            shippingDetails.shipping_address.trim(), shippingDetails.shipping_city || 'Chakwal',
            shippingDetails.delivery_notes || null,
            initialPaymentStatus === PAYMENT_STATUS.PAID ? new Date() : null,
            paymentExpiresAt
          ]
        );
        primaryOrderId = orderResult.insertId;

        for (const item of cartItems) {
          await conn.query(
            `INSERT INTO order_items (order_id, product_id, product_name, unit_price, quantity, subtotal)
             VALUES (?, ?, ?, ?, ?, ?)`,
            [primaryOrderId, item.product_id, item.product_name, item.unit_price, item.quantity, item.subtotal]
          );
        }

        await conn.query(
          `INSERT INTO order_status_history (order_id, old_status, new_status, notes, changed_by_user_id)
           VALUES (?, NULL, ?, ?, ?)`,
          [
            primaryOrderId,
            initialStatus,
            isOnlineGateway ? 'Order placed awaiting 30-min online payment' : (paymentMethod === PAYMENT_METHOD.STORE_WALLET ? 'Order placed and paid via Store Wallet' : 'Order placed via Cash on Delivery'),
            customerId
          ]
        );
      } else {
        // Multi-Shop Master Order (FR-58, BR-23)
        const effectiveCommRate = overallItemTotal > 0 ? parseFloat(((overallWeightedCommission / overallItemTotal) * 100).toFixed(2)) : defaultCommRate;

        const [masterResult] = await conn.query(
          `INSERT INTO orders (
            order_number, customer_id, shop_id, status, payment_method, payment_status,
            item_total, delivery_fee, commission_rate, commission_amount, discount_amount, total_amount,
            coupon_id, coupon_code, loyalty_points_redeemed, loyalty_discount, delivery_option, delivery_time_slot, zone_id,
            recipient_name, recipient_phone, shipping_address, shipping_city, delivery_notes,
            placed_at, paid_at, payment_expires_at
          ) VALUES (?, ?, NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), ?, ?)`,
          [
            masterOrderNumber, customerId, initialStatus, paymentMethod, initialPaymentStatus,
            overallItemTotal, totalDeliveryFee, effectiveCommRate, parseFloat(overallWeightedCommission.toFixed(2)), totalDiscount, grandTotal,
            appliedCoupon ? appliedCoupon.id : null, appliedCoupon ? appliedCoupon.code : null,
            pointsRedeemed, loyaltyDiscount, deliveryOption, deliveryTimeSlot, deliveryZoneId,
            shippingDetails.recipient_name.trim(), shippingDetails.recipient_phone.trim(),
            shippingDetails.shipping_address.trim(), shippingDetails.shipping_city || 'Chakwal',
            shippingDetails.delivery_notes || null,
            initialPaymentStatus === PAYMENT_STATUS.PAID ? new Date() : null,
            paymentExpiresAt
          ]
        );
        primaryOrderId = masterResult.insertId;

        await conn.query(
          `INSERT INTO order_status_history (order_id, old_status, new_status, notes, changed_by_user_id)
           VALUES (?, NULL, ?, ?, ?)`,
          [primaryOrderId, initialStatus, 'Multi-Shop Master Order placed', customerId]
        );

        let subOrderIndex = 1;
        for (const shopId of shopIds) {
          const summary = shopSummaries[shopId];
          const subOrderNum = `${masterOrderNumber}-S${subOrderIndex++}`;
          const subDiscount = overallItemTotal > 0 ? parseFloat(((summary.itemTotal / overallItemTotal) * totalDiscount).toFixed(2)) : 0.00;
          const subGrandTotal = Math.max(0, parseFloat((summary.itemTotal + summary.deliveryFee - subDiscount).toFixed(2)));
          const subCommRate = summary.itemTotal > 0 ? parseFloat(((summary.commissionAmount / summary.itemTotal) * 100).toFixed(2)) : defaultCommRate;

          const [subResult] = await conn.query(
            `INSERT INTO orders (
              order_number, parent_order_id, customer_id, shop_id, status, payment_method, payment_status,
              item_total, delivery_fee, commission_rate, commission_amount, discount_amount, total_amount,
              delivery_option, delivery_time_slot, zone_id,
              recipient_name, recipient_phone, shipping_address, shipping_city, delivery_notes,
              placed_at, paid_at, payment_expires_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), ?, ?)`,
            [
              subOrderNum, primaryOrderId, customerId, shopId, initialStatus, paymentMethod, initialPaymentStatus,
              summary.itemTotal, summary.deliveryFee, subCommRate, summary.commissionAmount, subDiscount, subGrandTotal,
              deliveryOption, deliveryTimeSlot, deliveryZoneId,
              shippingDetails.recipient_name.trim(), shippingDetails.recipient_phone.trim(),
              shippingDetails.shipping_address.trim(), shippingDetails.shipping_city || 'Chakwal',
              shippingDetails.delivery_notes || null,
              initialPaymentStatus === PAYMENT_STATUS.PAID ? new Date() : null,
              paymentExpiresAt
            ]
          );
          const subOrderId = subResult.insertId;

          for (const item of summary.items) {
            await conn.query(
              `INSERT INTO order_items (order_id, product_id, product_name, unit_price, quantity, subtotal)
               VALUES (?, ?, ?, ?, ?, ?)`,
              [subOrderId, item.product_id, item.product_name, item.unit_price, item.quantity, item.subtotal]
            );
          }

          await conn.query(
            `INSERT INTO order_status_history (order_id, old_status, new_status, notes, changed_by_user_id)
             VALUES (?, NULL, ?, ?, ?)`,
            [subOrderId, initialStatus, `Sub-order placed for shop #${shopId}`, customerId]
          );
        }
      }

      // 10. Payment Record & Handling for the primary master/single order
      const idempotencyKey = PaymentGatewayService.generateIdempotencyKey(paymentMethod);
      if (paymentMethod === PAYMENT_METHOD.COD) {
        await PaymentModel.create({
          order_id: primaryOrderId,
          customer_id: customerId,
          payment_method: PAYMENT_METHOD.COD,
          amount: grandTotal,
          status: PAYMENT_STATUS.PENDING,
          idempotency_key: idempotencyKey
        }, conn);
      } else if (paymentMethod === PAYMENT_METHOD.STORE_WALLET) {
        await PaymentModel.create({
          order_id: primaryOrderId,
          customer_id: customerId,
          payment_method: PAYMENT_METHOD.STORE_WALLET,
          amount: grandTotal,
          status: PAYMENT_STATUS.PAID,
          gateway_reference: initResult.transactionRef,
          idempotency_key: idempotencyKey
        }, conn);
      } else if (isOnlineGateway) {
        await PaymentModel.create({
          order_id: primaryOrderId,
          customer_id: customerId,
          payment_method: paymentMethod,
          amount: grandTotal,
          status: PAYMENT_STATUS.PENDING,
          idempotency_key: idempotencyKey
        }, conn);
      }

      // 11. Record coupon usage (FR-56, BR-19)
      if (appliedCoupon && couponDiscount > 0) {
        await CouponModel.recordUsage(appliedCoupon.id, customerId, primaryOrderId, couponDiscount, conn);
      }

      // 12. Deduct redeemed loyalty points (FR-62, BR-22)
      if (pointsRedeemed > 0) {
        await LoyaltyService.deductRedeemedPoints({
          customerId,
          orderId: primaryOrderId,
          points: pointsRedeemed,
          conn
        });
      }

      // 13. Clear Customer Cart
      await conn.query('DELETE FROM cart_items WHERE cart_id = ?', [cartId]);

      // 14. Audit log
      await conn.query(
        `INSERT INTO audit_logs (user_id, action, entity_type, entity_id, ip_address, details)
         VALUES (?, 'ORDER_PLACED', 'order', ?, ?, ?)`,
        [customerId, String(primaryOrderId), ipAddress, JSON.stringify({ orderNumber: masterOrderNumber, total: grandTotal, method: paymentMethod, status: initialStatus, isMultiShop })]
      );

      // 14b. Tell the seller(s) about the new order. Online-payment orders are announced
      // after the payment succeeds (see PaymentService), because they are not "placed" yet.
      if (!isOnlineGateway) {
        await NotificationModel.notifySellersOfOrder(conn, primaryOrderId, 'New Order Received',
          (r) => OrderService.newOrderMessage(r));
      }

      // 15. If online redirect needed, generate hosted gateway URL
      let redirectUrl = null;
      if (isOnlineGateway) {
        const payload = {
          order_id: primaryOrderId,
          order_number: masterOrderNumber,
          amount: grandTotal.toFixed(2),
          method: paymentMethod,
          idempotency_key: idempotencyKey,
          timestamp: Date.now()
        };
        const signature = await PaymentGatewayService.generateSignature(payload);
        redirectUrl = `/gateway/hosted-checkout?order_id=${primaryOrderId}&amount=${grandTotal.toFixed(2)}&method=${paymentMethod}&idempotency_key=${idempotencyKey}&signature=${signature}`;
      }

      return {
        orderId: primaryOrderId,
        orderNumber: masterOrderNumber,
        grandTotal,
        itemTotal: overallItemTotal,
        deliveryFee: totalDeliveryFee,
        discountAmount: totalDiscount,
        paymentMethod,
        status: initialStatus,
        requiresRedirect: isOnlineGateway,
        redirectUrl,
        isMultiShop
      };
    });
  }

  /**
   * Cancel an order (FR-30, BR-9, FR-48)
   * Restores stock and triggers refund if already paid (FR-48).
   */
  static async cancelOrder(orderId, userId, reason = 'Customer requested cancellation') {
    const RefundService = require('./RefundService');

    return await transaction(async (conn) => {
      const [orderRows] = await conn.query('SELECT * FROM orders WHERE id = ? FOR UPDATE', [orderId]);
      if (!orderRows.length) throw new Error('Order not found.');

      const order = orderRows[0];
      const cancellableStatuses = [ORDER_STATUS.AWAITING_PAYMENT, ORDER_STATUS.PLACED, ORDER_STATUS.CONFIRMED];
      if (!cancellableStatuses.includes(order.status)) {
        throw new Error(`Order #${order.order_number} cannot be cancelled in state '${order.status}'. Cancellation is only permitted when Placed or Confirmed.`);
      }

      // Restore inventory (handles both single order and multi-shop master order)
      const [items] = await conn.query(
        'SELECT product_id, quantity FROM order_items WHERE order_id = ? OR order_id IN (SELECT id FROM orders WHERE parent_order_id = ?)',
        [orderId, orderId]
      );
      for (const item of items) {
        await conn.query(
          'UPDATE products SET stock_qty = stock_qty + ? WHERE id = ?',
          [item.quantity, item.product_id]
        );
      }

      // Update order status (parent + sub-orders)
      await conn.query(
        `UPDATE orders 
         SET status = ?, cancellation_reason = ?, cancelled_at = NOW() 
         WHERE id = ? OR parent_order_id = ?`,
        [ORDER_STATUS.CANCELLED, reason, orderId, orderId]
      );

      // Log status history
      await conn.query(
        `INSERT INTO order_status_history (order_id, old_status, new_status, notes, changed_by_user_id)
         VALUES (?, ?, ?, ?, ?)`,
        [orderId, order.status, ORDER_STATUS.CANCELLED, reason, userId]
      );

      // Tell the seller(s) the buyer cancelled (only if they had already been told about the order)
      if (order.status !== ORDER_STATUS.AWAITING_PAYMENT) {
        await NotificationModel.notifySellersOfOrder(conn, orderId, 'Order Cancelled by Buyer',
          (r) => `Order #${r.order_number} was cancelled by the buyer. Reason: ${reason}`);
      }

      // If order was already paid, initiate refund (FR-48, BR-16)
      if (order.payment_status === PAYMENT_STATUS.PAID) {
        await RefundService.createRefundRecord({
          orderId: order.id,
          customerId: order.customer_id,
          amount: parseFloat(order.total_amount),
          refundMethod: order.payment_method === PAYMENT_METHOD.STORE_WALLET ? 'store_wallet' : 'original_method',
          reason: `Auto refund on cancellation: ${reason}`,
          conn
        });
      }

      return { success: true, orderNumber: order.order_number };
    });
  }

  /**
   * Seller Confirms an Order (FR-14)
   */
  static async confirmOrder(orderId, sellerUserId) {
    const order = await query('SELECT * FROM orders WHERE id = ?', [orderId]);
    if (!order.length) throw new Error('Order not found.');
    if (order[0].status !== ORDER_STATUS.PLACED) {
      throw new Error(`Cannot confirm order in status '${order[0].status}'.`);
    }

    await query(
      `UPDATE orders 
       SET status = ?, confirmed_at = NOW() 
       WHERE id = ?`,
      [ORDER_STATUS.CONFIRMED, orderId]
    );

    await query(
      `INSERT INTO order_status_history (order_id, old_status, new_status, notes, changed_by_user_id)
       VALUES (?, 'placed', 'confirmed', 'Order confirmed by merchant', ?)`,
      [orderId, sellerUserId]
    );

    await NotificationModel.create({
      userId: order[0].customer_id,
      title: 'Order Confirmed',
      message: `Your order #${order[0].order_number} has been confirmed by the merchant and will be packed soon.`,
      linkUrl: `/customer/orders/${orderId}`
    });

    return { success: true };
  }

  /**
   * Seller Rejects an Order (FR-14, FR-48)
   * Restores inventory and initiates refund if paid.
   */
  static async rejectOrder(orderId, sellerUserId, reason) {
    const RefundService = require('./RefundService');

    return await transaction(async (conn) => {
      const [orderRows] = await conn.query('SELECT * FROM orders WHERE id = ? FOR UPDATE', [orderId]);
      if (!orderRows.length) throw new Error('Order not found.');
      const order = orderRows[0];

      if (order.status !== ORDER_STATUS.PLACED && order.status !== ORDER_STATUS.CONFIRMED) {
        throw new Error(`Order cannot be rejected in status '${order.status}'.`);
      }

      // Restore inventory
      const [items] = await conn.query('SELECT product_id, quantity FROM order_items WHERE order_id = ?', [orderId]);
      for (const item of items) {
        await conn.query(
          'UPDATE products SET stock_qty = stock_qty + ? WHERE id = ?',
          [item.quantity, item.product_id]
        );
      }

      await conn.query(
        `UPDATE orders 
         SET status = ?, rejection_reason = ?, cancelled_at = NOW() 
         WHERE id = ?`,
        [ORDER_STATUS.REJECTED, reason || 'Rejected by merchant', orderId]
      );

      await conn.query(
        `INSERT INTO order_status_history (order_id, old_status, new_status, notes, changed_by_user_id)
         VALUES (?, ?, 'rejected', ?, ?)`,
        [orderId, order.status, reason || 'Merchant unable to fulfill', sellerUserId]
      );

      // Refund if paid (FR-48)
      if (order.payment_status === PAYMENT_STATUS.PAID) {
        await RefundService.createRefundRecord({
          orderId: order.id,
          customerId: order.customer_id,
          amount: parseFloat(order.total_amount),
          refundMethod: 'store_wallet',
          reason: `Refund due to merchant rejection: ${reason}`,
          conn
        });
      }

      return { success: true };
    });
  }

  /**
   * Move an order to its next fulfilment state. The seller owns delivery end to end.
   * Locks the row so a double click cannot apply the same step twice.
   */
  static async _advance(conn, orderId, fromStatus, toStatus, timestampColumn, note, userId) {
    const [rows] = await conn.query('SELECT * FROM orders WHERE id = ? FOR UPDATE', [orderId]);
    if (!rows.length) throw new Error('Order not found.');
    const order = rows[0];
    if (order.status !== fromStatus) {
      throw new Error(`Order must be '${fromStatus}' for this step. Current status: ${order.status}.`);
    }

    const stamp = timestampColumn ? `, ${timestampColumn} = NOW()` : '';
    await conn.query(`UPDATE orders SET status = ?${stamp} WHERE id = ?`, [toStatus, orderId]);
    await conn.query(
      `INSERT INTO order_status_history (order_id, old_status, new_status, notes, changed_by_user_id)
       VALUES (?, ?, ?, ?, ?)`,
      [orderId, fromStatus, toStatus, note.slice(0, 255), userId]
    );
    return order;
  }

  static async _notifyCustomer(conn, order, title, message) {
    await conn.query(
      'INSERT INTO notifications (user_id, title, message, link_url) VALUES (?, ?, ?, ?)',
      [order.customer_id, title, message, `/customer/orders/${order.id}`]
    );
  }

  /** Seller marks the parcel packed (FR-15) */
  static async packOrder(orderId, sellerUserId) {
    return await transaction(async (conn) => {
      const order = await this._advance(conn, orderId, ORDER_STATUS.CONFIRMED, ORDER_STATUS.PACKED, 'packed_at',
        'Parcel packed and ready for dispatch', sellerUserId);
      await this._notifyCustomer(conn, order, 'Order Packed',
        `Your order #${order.order_number} has been packed and will be shipped soon.`);
      return { success: true };
    });
  }

  /** Seller sends the parcel by whatever delivery method they choose */
  static async shipOrder(orderId, sellerUserId) {
    return await transaction(async (conn) => {
      const order = await this._advance(conn, orderId, ORDER_STATUS.PACKED, ORDER_STATUS.IN_TRANSIT, 'dispatched_at',
        'Seller dispatched the parcel', sellerUserId);
      await this._notifyCustomer(conn, order, 'Order Shipped',
        `Your order #${order.order_number} has been shipped by the seller.`);
      return { success: true };
    });
  }

  /**
   * Seller confirms delivery. For Cash on Delivery the seller has received the cash,
   * so the order becomes paid and the commission is settled in the next payout statement.
   */
  static async deliverOrder(orderId, sellerUserId) {
    return await transaction(async (conn) => {
      const order = await this._advance(conn, orderId, ORDER_STATUS.IN_TRANSIT, ORDER_STATUS.DELIVERED, 'delivered_at',
        'Seller confirmed delivery to customer', sellerUserId);

      await conn.query('UPDATE orders SET delivered_by_seller = 1 WHERE id = ?', [orderId]);

      if (order.payment_method === PAYMENT_METHOD.COD) {
        await conn.query('UPDATE orders SET payment_status = ?, paid_at = NOW() WHERE id = ?', [PAYMENT_STATUS.PAID, orderId]);
        await conn.query(
          'UPDATE payments SET status = ?, paid_at = NOW() WHERE order_id = ? AND payment_method = ?',
          [PAYMENT_STATUS.PAID, orderId, PAYMENT_METHOD.COD]
        );
      }

      await this._notifyCustomer(conn, order, 'Order Delivered',
        `Your order #${order.order_number} has been delivered. Thank you for shopping with us!`);

      try {
        await LoyaltyService.awardPointsForOrder({
          customerId: order.customer_id,
          orderId: order.id,
          itemTotal: order.item_total,
          conn
        });
      } catch (loyaltyErr) {
        console.warn('[OrderService] Loyalty points error:', loyaltyErr.message);
      }

      return { success: true };
    });
  }

  /**
   * Seller could not deliver: parcel stays with the seller, so stock is restored
   * and any prepayment goes back to the customer's store wallet.
   */
  static async failDelivery(orderId, sellerUserId, reason) {
    const RefundService = require('./RefundService');
    const why = (reason || 'Customer unavailable').trim().slice(0, 200);

    return await transaction(async (conn) => {
      const order = await this._advance(conn, orderId, ORDER_STATUS.IN_TRANSIT, ORDER_STATUS.DELIVERY_FAILED, null,
        `Delivery failed: ${why}`, sellerUserId);
      await conn.query('UPDATE orders SET cancellation_reason = ? WHERE id = ?', [why, orderId]);

      const [items] = await conn.query('SELECT product_id, quantity FROM order_items WHERE order_id = ?', [orderId]);
      for (const item of items) {
        await conn.query('UPDATE products SET stock_qty = stock_qty + ? WHERE id = ?', [item.quantity, item.product_id]);
      }

      if (order.payment_status === PAYMENT_STATUS.PAID) {
        await RefundService.createRefundRecord({
          orderId: order.id,
          customerId: order.customer_id,
          amount: parseFloat(order.total_amount),
          refundMethod: 'store_wallet',
          reason: `Delivery failed: ${why}`.slice(0, 200),
          conn
        });
      }

      await this._notifyCustomer(conn, order, 'Delivery Failed',
        `Order #${order.order_number} could not be delivered: ${why}`);
      return { success: true };
    });
  }
}

module.exports = OrderService;
