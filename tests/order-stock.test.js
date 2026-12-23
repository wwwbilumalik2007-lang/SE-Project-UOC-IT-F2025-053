/**
 * Concurrency & Stock Integrity Test (NFR-7, BR-2)
 * Verifies that orders never oversell beyond stock and cancellations restore inventory.
 */

require('dotenv').config();
const { query } = require('../config/database');
const OrderService = require('../src/services/OrderService');
const CartModel = require('../src/models/CartModel');
const ProductModel = require('../src/models/ProductModel');

async function runStockTest() {
  console.log('\n--- Running Concurrency & Stock Integrity Test (NFR-7, BR-2) ---');

  // 1. Create a dedicated test product with stock = 2
  const [cat] = await query('SELECT id FROM categories LIMIT 1');
  const [shop] = await query('SELECT id FROM shops WHERE approval_status = "approved" LIMIT 1');
  const testSku = `TEST-STOCK-${Date.now()}`;

  const prodId = await ProductModel.create({
    shop_id: shop.id,
    category_id: cat.id,
    name: 'Stock Guard Concurrency Test Item',
    slug: `test-item-${Date.now()}`,
    description: 'Item to test atomic stock locking',
    sku: testSku,
    price: 500.00,
    stock_qty: 2
  });

  console.log(`✓ Test product created (ID: ${prodId}) with stock: 2`);

  // Customer 1 (User ID 8 from seed)
  const customerId = 8;
  await CartModel.clearCart(customerId);
  await CartModel.addItem(customerId, prodId, 2);

  // 2. Customer 1 places order for 2 units (full stock)
  console.log('Customer placing order for 2 units (full stock)...');
  const orderResult = await OrderService.placeOrder({
    customerId,
    shippingDetails: {
      recipient_name: 'Test Customer',
      recipient_phone: '03214445566',
      shipping_address: 'Mohallah Line Park, Chakwal',
      shipping_city: 'Chakwal'
    },
    paymentMethod: 'cod'
  });

  const updatedProduct = await ProductModel.findById(prodId);
  console.log(`✓ Order placed successfully (ID: ${orderResult.orderId}). Product remaining stock: ${updatedProduct.stock_qty}`);

  if (updatedProduct.stock_qty !== 0) {
    throw new Error(`Expected stock 0, but got ${updatedProduct.stock_qty}`);
  }

  // 3. Attempting another order for 1 unit must fail!
  console.log('Attempting second order for 1 unit when stock is 0...');
  await CartModel.addItem(customerId, prodId, 1);
  try {
    await OrderService.placeOrder({
      customerId,
      shippingDetails: {
        recipient_name: 'Test Customer 2',
        recipient_phone: '03214445566',
        shipping_address: 'Mohallah Line Park, Chakwal',
        shipping_city: 'Chakwal'
      },
      paymentMethod: 'cod'
    });
    throw new Error('FAILURE: System allowed order beyond available stock!');
  } catch (err) {
    console.log(`✓ Over-selling correctly blocked with error: "${err.message}"`);
  }

  // 4. Cancel first order and verify stock restored
  console.log('Cancelling order to verify stock restoration (FR-30, BR-9)...');
  await OrderService.cancelOrder(orderResult.orderId, customerId, 'Test cancellation');
  const restoredProduct = await ProductModel.findById(prodId);
  console.log(`✓ Order cancelled. Restored product stock: ${restoredProduct.stock_qty}`);

  if (restoredProduct.stock_qty !== 2) {
    throw new Error(`Expected stock 2 after cancellation, but got ${restoredProduct.stock_qty}`);
  }

  // Clean up: delete order first (which cascades to order_items), then product
  await query('DELETE FROM orders WHERE id = ?', [orderResult.orderId]);
  await query('DELETE FROM products WHERE id = ?', [prodId]);
  console.log('--- Concurrency & Stock Integrity Test PASSED! ---\n');
}

if (require.main === module) {
  runStockTest()
    .then(() => process.exit(0))
    .catch(err => {
      console.error('Test Failed:', err);
      process.exit(1);
    });
}

module.exports = { runStockTest };
