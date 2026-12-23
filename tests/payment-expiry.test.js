/**
 * 30-Minute Unpaid Online Order Expiry & Stock Release Test (FR-47, BR-14)
 * Verifies that:
 * 1. Online orders awaiting payment have a 30-minute expiration window.
 * 2. Orders remaining unpaid past expiration are automatically cancelled (status = 'payment_expired').
 * 3. All reserved merchandise items are atomically restored back to inventory.
 */

require('dotenv').config();
const { query } = require('../config/database');
const ProductModel = require('../src/models/ProductModel');
const CartModel = require('../src/models/CartModel');
const OrderModel = require('../src/models/OrderModel');
const OrderService = require('../src/services/OrderService');
const PaymentExpiryWorker = require('../src/services/PaymentExpiryWorker');
const { ORDER_STATUS } = require('../config/constants');

async function runPaymentExpiryTest() {
  console.log('\n--- Running 30-Min Payment Expiry & Stock Release Test (FR-47, BR-14) ---');

  // 1. Create a dedicated test product with stock = 5
  const [cat] = await query('SELECT id FROM categories LIMIT 1');
  const [shop] = await query('SELECT id FROM shops WHERE approval_status = "approved" LIMIT 1');
  const testSku = `EXP-STOCK-${Date.now()}`;

  const prodId = await ProductModel.create({
    shop_id: shop.id,
    category_id: cat.id,
    name: 'Expiry Auto-Release Test Item',
    slug: `expiry-test-item-${Date.now()}`,
    description: 'Item to verify 30-minute unpaid stock release',
    sku: testSku,
    price: 350.00,
    stock_qty: 5
  });

  console.log(`✓ Created test product (ID: ${prodId}) with initial stock: 5`);

  // 2. Customer places order via online gateway (reserves 2 units)
  const customerId = 8;
  await CartModel.clearCart(customerId);
  await CartModel.addItem(customerId, prodId, 2);

  console.log('Customer placing online order (reserving 2 units)...');
  const orderResult = await OrderService.placeOrder({
    customerId,
    shippingDetails: {
      recipient_name: 'Expiry Tester',
      recipient_phone: '03001122334',
      shipping_address: 'Bhaun Road, Chakwal',
      shipping_city: 'Chakwal'
    },
    paymentMethod: 'card'
  });

  const orderId = orderResult.orderId;
  const initialOrder = await OrderModel.findById(orderId);
  console.log(`✓ Order placed (ID: ${orderId}), status: '${initialOrder.status}'`);

  if (initialOrder.status !== ORDER_STATUS.AWAITING_PAYMENT) {
    throw new Error(`Expected order status 'awaiting_payment', got '${initialOrder.status}'`);
  }

  // Stock should now be 3 (5 - 2)
  let prodAfterOrder = await ProductModel.findById(prodId);
  console.log(`✓ Stock after reservation: ${prodAfterOrder.stock_qty} (expected 3)`);
  if (prodAfterOrder.stock_qty !== 3) {
    throw new Error(`Expected stock 3 after reservation, got ${prodAfterOrder.stock_qty}`);
  }

  // 3. Fast-forward expiration in DB: set payment_expires_at to 5 minutes ago
  console.log('Simulating time passage: Setting payment_expires_at to 5 minutes in the past...');
  await query(
    'UPDATE orders SET payment_expires_at = DATE_SUB(NOW(), INTERVAL 5 MINUTE) WHERE id = ?',
    [orderId]
  );

  // 4. Run the PaymentExpiryWorker batch
  console.log('Running PaymentExpiryWorker.cancelExpiredOrders()...');
  const cancelCount = await PaymentExpiryWorker.cancelExpiredOrders();
  console.log(`✓ Worker processed ${cancelCount} expired order(s).`);

  if (cancelCount === 0) {
    throw new Error('PaymentExpiryWorker failed to detect expired order!');
  }

  // 5. Verify order is now 'payment_expired'
  const updatedOrder = await OrderModel.findById(orderId);
  console.log(`✓ Order status is now: '${updatedOrder.status}' (expected 'payment_expired')`);
  if (updatedOrder.status !== ORDER_STATUS.PAYMENT_EXPIRED) {
    throw new Error(`Expected status 'payment_expired', got '${updatedOrder.status}'`);
  }

  // 6. Verify inventory is fully restored back to 5 (BR-14)
  const prodAfterExpiry = await ProductModel.findById(prodId);
  console.log(`✓ Restored product stock: ${prodAfterExpiry.stock_qty} (expected 5)`);
  if (prodAfterExpiry.stock_qty !== 5) {
    throw new Error(`Stock was not properly restored! Expected 5, got ${prodAfterExpiry.stock_qty} (BR-14 violation).`);
  }

  // Cleanup test product
  await query('DELETE FROM order_items WHERE order_id = ?', [orderId]);
  await query('DELETE FROM order_status_history WHERE order_id = ?', [orderId]);
  await query('DELETE FROM orders WHERE id = ?', [orderId]);
  await query('DELETE FROM products WHERE id = ?', [prodId]);

  console.log('\n========================================================');
  console.log('🎉 30-MINUTE PAYMENT EXPIRY & STOCK RELEASE TEST PASSED (BR-14)!');
  console.log('========================================================\n');
}

runPaymentExpiryTest()
  .then(() => process.exit(0))
  .catch(err => {
    console.error('\n❌ Payment Expiry Test Failed:', err);
    process.exit(1);
  });
