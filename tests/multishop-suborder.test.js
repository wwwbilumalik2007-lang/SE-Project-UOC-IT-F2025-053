/**
 * Multi-Shop Checkout & Sub-Orders Fulfillment Test (FR-58, BR-23)
 */

const assert = require('assert');
const { query } = require('../config/database');
const OrderService = require('../src/services/OrderService');
const CartModel = require('../src/models/CartModel');
const OrderModel = require('../src/models/OrderModel');

async function runMultiShopTest() {
  console.log('\n--- Running Multi-Shop Sub-Orders Fulfillment Test (FR-58, BR-23) ---');

  const customerId = 4; // Demo Customer

  // 1. Ensure we have products from at least 2 distinct shops
  const shops = await query('SELECT id, name FROM shops WHERE approval_status = "approved" LIMIT 2');
  if (shops.length < 2) {
    // Create a temporary second shop for test
    const shopRes = await query(
      `INSERT INTO shops (seller_id, name, slug, address, phone, approval_status)
       VALUES (2, 'Second Test Shop Chakwal', 'second-test-shop', 'Talagang Road', '03009999999', 'approved')`
    );
    shops.push({ id: shopRes.insertId, name: 'Second Test Shop Chakwal' });
  }

  const shop1Id = shops[0].id;
  const shop2Id = shops[1].id;

  // Create 2 test products in different shops
  const now = Date.now();
  const prod1 = await query(
    `INSERT INTO products (shop_id, category_id, name, slug, sku, price, stock_qty, is_active)
     VALUES (?, 1, 'MultiShop Test Item 1', 'ms-test-1-${now}', 'SKU-MS1-${now}', 500.00, 10, 1)`,
    [shop1Id]
  );
  const prod2 = await query(
    `INSERT INTO products (shop_id, category_id, name, slug, sku, price, stock_qty, is_active)
     VALUES (?, 1, 'MultiShop Test Item 2', 'ms-test-2-${now}', 'SKU-MS2-${now}', 800.00, 10, 1)`,
    [shop2Id]
  );

  // 2. Clear customer cart & add items from both shops
  const cartRows = await query('SELECT id FROM carts WHERE customer_id = ?', [customerId]);
  let cartId;
  if (!cartRows.length) {
    const res = await query('INSERT INTO carts (customer_id) VALUES (?)', [customerId]);
    cartId = res.insertId;
  } else {
    cartId = cartRows[0].id;
    await query('DELETE FROM cart_items WHERE cart_id = ?', [cartId]);
  }

  await query('INSERT INTO cart_items (cart_id, product_id, quantity) VALUES (?, ?, 2)', [cartId, prod1.insertId]);
  await query('INSERT INTO cart_items (cart_id, product_id, quantity) VALUES (?, ?, 1)', [cartId, prod2.insertId]);
  console.log(`✓ Cart populated with items from 2 shops (Shop #${shop1Id} and Shop #${shop2Id}).`);

  // 3. Place order through OrderService (atomic multi-shop sub-order split)
  const orderResult = await OrderService.placeOrder({
    customerId,
    shippingDetails: {
      recipient_name: 'Ali Ahmed',
      recipient_phone: '0300-1112233',
      shipping_address: 'House 12, Street 4, Satellite Town',
      shipping_city: 'Chakwal'
    },
    paymentMethod: 'cod'
  });

  assert(orderResult.isMultiShop, 'Order must be flagged as multi-shop');
  console.log(`✓ Multi-Shop master order placed successfully (ID: ${orderResult.orderId}, Number: ${orderResult.orderNumber}).`);

  // 4. Verify sub-orders created in DB
  const subOrders = await query('SELECT * FROM orders WHERE parent_order_id = ? ORDER BY id ASC', [orderResult.orderId]);
  assert.strictEqual(subOrders.length, 2, 'Exactly 2 child sub-orders must be generated for 2 shops (BR-23)');
  console.log(`✓ Exactly 2 child sub-orders created in DB:`);
  console.log(`  Sub-Order 1: ${subOrders[0].order_number} (Shop #${subOrders[0].shop_id}, Total: Rs. ${subOrders[0].total_amount})`);
  console.log(`  Sub-Order 2: ${subOrders[1].order_number} (Shop #${subOrders[1].shop_id}, Total: Rs. ${subOrders[1].total_amount})`);

  // Verify stock was deducted properly (Item 1: 10 - 2 = 8, Item 2: 10 - 1 = 9)
  const [stockP1] = await query('SELECT stock_qty FROM products WHERE id = ?', [prod1.insertId]);
  const [stockP2] = await query('SELECT stock_qty FROM products WHERE id = ?', [prod2.insertId]);
  assert.strictEqual(stockP1.stock_qty, 8, 'Product 1 stock must be 8');
  assert.strictEqual(stockP2.stock_qty, 9, 'Product 2 stock must be 9');
  console.log(`✓ Inventory stock deducted accurately across shops: Product 1 = 8, Product 2 = 9.`);

  // 5. Test multi-shop order cancellation and stock restoration
  console.log('Cancelling master multi-shop order to verify cascading stock restoration...');
  await OrderService.cancelOrder(orderResult.orderId, customerId, 'Test cancellation');

  const [restoredP1] = await query('SELECT stock_qty FROM products WHERE id = ?', [prod1.insertId]);
  const [restoredP2] = await query('SELECT stock_qty FROM products WHERE id = ?', [prod2.insertId]);
  assert.strictEqual(restoredP1.stock_qty, 10, 'Product 1 stock must be restored to 10');
  assert.strictEqual(restoredP2.stock_qty, 10, 'Product 2 stock must be restored to 10');
  console.log(`✓ Stock restored to original 10 for both products across all sub-orders!`);

  // Cleanup test orders and products so database remains clean with zero dummy items
  const cleanupSubOrders = await query('SELECT id FROM orders WHERE parent_order_id = ?', [orderResult.orderId]);
  const allOrderIds = [orderResult.orderId, ...cleanupSubOrders.map(s => s.id)];
  await query(`DELETE FROM order_items WHERE order_id IN (${allOrderIds.join(',')})`);
  await query(`DELETE FROM orders WHERE id IN (${allOrderIds.join(',')})`);
  await query(`DELETE FROM products WHERE id IN (${prod1.insertId}, ${prod2.insertId})`);
  console.log('✓ Test multi-shop products and orders cleaned up.');

  console.log('\n========================================================');
  console.log('🎉 MULTI-SHOP SUB-ORDERS TEST PASSED (FR-58, BR-23)!');
  console.log('========================================================\n');
}

runMultiShopTest().then(() => process.exit(0)).catch(err => {
  console.error('Test failed:', err);
  process.exit(1);
});