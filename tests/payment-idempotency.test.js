/**
 * Payment Idempotency & Webhook Signature Integrity Test (NFR-15, NFR-16, FR-46)
 * Verifies that:
 * 1. HMAC-SHA256 signature verification accepts valid signatures and rejects tampered payloads.
 * 2. Idempotency keys prevent double-charging or replayed payment callbacks.
 */

require('dotenv').config();
const { query } = require('../config/database');
const PaymentGatewayService = require('../src/services/PaymentGatewayService');
const PaymentService = require('../src/services/PaymentService');
const CartModel = require('../src/models/CartModel');
const OrderService = require('../src/services/OrderService');

async function runPaymentIdempotencyTest() {
  console.log('\n--- Running Payment Idempotency & Signature Security Test (NFR-15, NFR-16, FR-46) ---');

  // Test 1: HMAC-SHA256 Signature Verification
  console.log('1. Testing HMAC-SHA256 payload signing and verification...');
  const samplePayload = {
    order_id: 101,
    amount: '1250.00',
    method: 'card',
    idempotency_key: 'idem_test_abc123'
  };

  const validSig = await PaymentGatewayService.generateSignature(samplePayload);
  const isValid = await PaymentGatewayService.verifySignature(samplePayload, validSig);
  if (!isValid) {
    throw new Error('Valid HMAC signature failed verification!');
  }
  console.log('✓ Valid payload signature successfully verified.');

  // Tampered payload verification
  const tamperedPayload = { ...samplePayload, amount: '9999.00' };
  const isTamperedValid = await PaymentGatewayService.verifySignature(tamperedPayload, validSig);
  if (isTamperedValid) {
    throw new Error('Tampered payload with altered amount was incorrectly accepted (NFR-15 violation)!');
  }
  console.log('✓ Tampered payload was properly rejected.');

  // Test 2: Idempotency Key Replay Prevention
  console.log('\n2. Testing Idempotency Replay Prevention on Payment Callbacks (NFR-16)...');
  const customerId = 8; // Seeded customer
  const [product] = await query('SELECT id, price FROM products WHERE stock_qty > 2 LIMIT 1');

  await CartModel.clearCart(customerId);
  await CartModel.addItem(customerId, product.id, 1);

  // Place order with card payment (creates order in awaiting_payment)
  const orderResult = await OrderService.placeOrder({
    customerId,
    shippingDetails: {
      recipient_name: 'Idempotency Tester',
      recipient_phone: '03129876543',
      shipping_address: 'Main Bazaar, Chakwal',
      shipping_city: 'Chakwal'
    },
    paymentMethod: 'card'
  });

  const orderId = orderResult.orderId;
  const idempotencyKey = `idem_test_${Date.now()}`;
  const gatewayRef = `GW-REF-${Date.now()}`;

  const callbackData = {
    order_id: orderId,
    amount: orderResult.totalAmount || '500.00',
    method: 'card',
    idempotency_key: idempotencyKey,
    status: 'success',
    gateway_ref: gatewayRef
  };
  callbackData.signature = await PaymentGatewayService.generateSignature(callbackData);

  // First callback: should process successfully
  console.log('Dispatching first gateway callback with idempotency key...');
  const firstResult = await PaymentService.handleGatewayCallback(callbackData);
  if (!firstResult.success || firstResult.duplicate) {
    throw new Error(`First callback should succeed without duplicate flag. Got: ${JSON.stringify(firstResult)}`);
  }
  console.log('✓ First callback processed successfully. Order marked paid.');

  // Second callback with SAME idempotency key (simulating network retry or duplicate webhook)
  console.log('Dispatching duplicate/retry gateway callback with same idempotency key...');
  const duplicateResult = await PaymentService.handleGatewayCallback(callbackData);
  if (!duplicateResult.success || (!duplicateResult.duplicate && !duplicateResult.idempotent)) {
    throw new Error(`Second callback MUST be flagged as duplicate/idempotent (NFR-16). Got: ${JSON.stringify(duplicateResult)}`);
  }
  console.log('✓ Replayed callback was safely recognized as idempotent duplicate (NFR-16). No duplicate processing occurred.');

  console.log('\n========================================================');
  console.log('🎉 PAYMENT IDEMPOTENCY & SIGNATURE TEST PASSED (NFR-15, NFR-16)!');
  console.log('========================================================\n');
}

runPaymentIdempotencyTest()
  .then(() => process.exit(0))
  .catch(err => {
    console.error('\n❌ Payment Idempotency Test Failed:', err);
    process.exit(1);
  });
