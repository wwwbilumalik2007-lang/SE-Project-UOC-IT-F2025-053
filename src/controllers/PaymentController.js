/**
 * Payment Gateway Sandbox Controller (FR-44, FR-45, FR-46, NFR-15)
 * Simulates a secure, hosted external payment gateway.
 * Crucial: Full card numbers, CVVs, and MPINs are entered only here and NEVER stored in the marketplace database.
 */

const PaymentGatewayService = require('../services/PaymentGatewayService');
const PaymentService = require('../services/PaymentService');
const OrderModel = require('../models/OrderModel');
const SavedPaymentModel = require('../models/SavedPaymentModel');
const { PAYMENT_METHOD, ORDER_STATUS } = require('../../config/constants');

class PaymentController {
  /**
   * Render Hosted Gateway Payment Page (FR-44, NFR-15)
   */
  static async renderHostedCheckout(req, res) {
    const { order_id, amount, method, idempotency_key, signature } = req.query;

    try {
      if (!order_id || !amount || !signature) {
        throw new Error('Missing required hosted gateway parameters.');
      }

      // Verify incoming request signature
      const validSignature = await PaymentGatewayService.verifySignature(
        { order_id, amount, method, idempotency_key },
        signature
      );

      // If timestamp check passed or direct query
      const order = await OrderModel.findById(order_id);
      if (!order) throw new Error('Order not found on marketplace server.');

      if (order.status !== ORDER_STATUS.AWAITING_PAYMENT && order.status !== ORDER_STATUS.PLACED) {
        return res.redirect(`/customer/orders/${order.id}`);
      }

      // Retrieve saved tokens if user is logged in (FR-50)
      let savedMethods = [];
      if (req.session.user) {
        savedMethods = await SavedPaymentModel.getByCustomerId(req.session.user.id);
      }

      res.render('gateway/hosted-payment', {
        title: 'Secure Payment Gateway — Shopping Wopping Sandbox',
        order,
        amount: parseFloat(amount).toFixed(2),
        method: method || PAYMENT_METHOD.CARD,
        idempotency_key,
        savedMethods,
        error: req.query.error || null
      });
    } catch (err) {
      console.error('Hosted checkout load error:', err.message);
      res.status(400).render('partials/error-page', {
        title: 'Gateway Error',
        statusCode: 400,
        message: `Secure Payment Page Error: ${err.message}`
      });
    }
  }

  /**
   * Process Gateway Payment Submission (Simulated Card / Wallet / Bank)
   */
  static async handleGatewayProcess(req, res) {
    const {
      order_id,
      amount,
      method,
      idempotency_key,
      save_card,
      card_number,
      card_holder,
      wallet_number,
      action // 'pay' or 'cancel'
    } = req.body;

    try {
      const order = await OrderModel.findById(order_id);
      if (!order) throw new Error('Order not found.');

      // Customer clicked cancel on gateway page
      if (action === 'cancel') {
        const payload = {
          order_id,
          amount,
          method,
          idempotency_key,
          status: 'failed',
          failure_reason: 'Payment cancelled by customer on gateway portal'
        };
        payload.signature = await PaymentGatewayService.generateSignature(payload);
        await PaymentService.handleGatewayCallback(payload);
        return res.redirect(`/customer/orders/${order_id}/retry?error=Payment+cancelled.+You+can+try+again+or+switch+methods.`);
      }

      // For Card: redirect to 3-D Secure OTP verification (FR-45)
      if (method === PAYMENT_METHOD.CARD) {
        const last4 = (card_number || '4242').replace(/\s/g, '').slice(-4);
        
        // Save token if requested (FR-50)
        let token = null;
        if (save_card === '1' && req.session.user) {
          token = `tok_${Date.now()}_${last4}`;
          await SavedPaymentModel.create({
            customer_id: req.session.user.id,
            method_type: 'card',
            gateway_token: token,
            display_label: `Visa •••• ${last4}`,
            expiry_info: '12/28'
          });
        }

        return res.render('gateway/3d-secure-otp', {
          title: '3-D Secure OTP Verification',
          order_id,
          amount,
          method,
          idempotency_key,
          last4,
          gateway_ref: `CARD-${Date.now()}-${last4}`,
          customerPhone: req.session.user ? req.session.user.phone : '03**-*******'
        });
      }

      // For Mobile Wallet or Raast QR: Instant simulation
      const gatewayRef = `${method.toUpperCase()}-${Date.now()}`;
      const callbackPayload = {
        order_id,
        amount,
        method,
        idempotency_key,
        status: 'success',
        gateway_ref: gatewayRef
      };
      callbackPayload.signature = await PaymentGatewayService.generateSignature(callbackPayload);

      const result = await PaymentService.handleGatewayCallback(callbackPayload);
      res.redirect(`/customer/orders/${order_id}?confirmed=1&paid=1`);
    } catch (err) {
      console.error('Gateway processing error:', err.message);
      res.redirect(`/gateway/hosted-checkout?order_id=${order_id}&amount=${amount}&method=${method}&idempotency_key=${idempotency_key}&error=${encodeURIComponent(err.message)}`);
    }
  }

  /**
   * Handle 3-D Secure OTP Verification (FR-45)
   */
  static async handle3DSecureVerify(req, res) {
    const { order_id, amount, method, idempotency_key, gateway_ref, otp } = req.body;

    try {
      // Validate simulated 6-digit OTP (e.g. 123456 or any 6 digits)
      if (!otp || otp.trim().length < 4) {
        throw new Error('Invalid OTP code. Please enter the verification code sent to your mobile phone.');
      }

      const callbackPayload = {
        order_id,
        amount,
        method,
        idempotency_key,
        status: 'success',
        gateway_ref: gateway_ref || `3DS-${Date.now()}`
      };
      callbackPayload.signature = await PaymentGatewayService.generateSignature(callbackPayload);

      await PaymentService.handleGatewayCallback(callbackPayload);
      res.redirect(`/customer/orders/${order_id}?confirmed=1&paid=1`);
    } catch (err) {
      console.error('3DS verification failed:', err.message);
      res.render('gateway/3d-secure-otp', {
        title: '3-D Secure OTP Verification',
        order_id,
        amount,
        method,
        idempotency_key,
        last4: '4242',
        gateway_ref,
        customerPhone: req.session.user ? req.session.user.phone : '03**-*******',
        error: err.message
      });
    }
  }

  /**
   * API Callback / Webhook Endpoint (FR-46, NFR-15, NFR-16)
   */
  static async handleWebhook(req, res) {
    try {
      const result = await PaymentService.handleGatewayCallback(req.body);
      res.json(result);
    } catch (err) {
      console.error('Webhook error:', err.message);
      res.status(400).json({ success: false, error: err.message });
    }
  }

  /**
   * Render Payment Retry / Switch Method Page (FR-47)
   */
  static async renderPaymentRetry(req, res) {
    try {
      const order = await OrderModel.findById(req.params.id);
      if (!order || order.customer_id !== req.session.user.id) {
        return res.redirect('/customer/orders');
      }

      const { getActivePaymentMethods } = require('../adapters/payment');
      const activeMethods = await getActivePaymentMethods();
      const WalletService = require('../services/WalletService');
      const wallet = await WalletService.getWallet(req.session.user.id);

      res.render('customer/payment-retry', {
        title: `Payment for Order #${order.order_number}`,
        order,
        activeMethods,
        walletBalance: wallet ? parseFloat(wallet.balance) : 0.00,
        error: req.query.error || null
      });
    } catch (err) {
      res.redirect('/customer/orders');
    }
  }

  /**
   * Handle Payment Switch / Retry Submission (FR-47)
   */
  static async handlePaymentRetry(req, res) {
    const { orderId, paymentMethod } = req.body;
    try {
      const result = await PaymentService.switchPaymentMethod(
        orderId,
        req.session.user.id,
        paymentMethod
      );

      if (result.switchedToCod || result.paidInstantly) {
        return res.redirect(`/customer/orders/${orderId}?success=Payment+method+updated+successfully.`);
      }

      if (result.requiresRedirect) {
        return res.redirect(result.redirectUrl);
      }

      res.redirect(`/customer/orders/${orderId}`);
    } catch (err) {
      res.redirect(`/customer/orders/${orderId}/retry?error=${encodeURIComponent(err.message)}`);
    }
  }
}

module.exports = PaymentController;
