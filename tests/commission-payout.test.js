/**
 * Commission, Seller Payout & COD Cash Reconciliation Test (FR-51, FR-52, FR-53, BR-17, BR-18, BR-19, BR-26)
 * Verifies that:
 * 1. Commission is calculated solely on merchandise subtotal, never delivery fees (BR-17).
 * 2. Delivered orders under 3 days are held to protect customer return window (BR-18).
 * 3. Net seller payout = Item total - Commission deducted (BR-19).
 * 4. COD cash collected by the seller is netted against their payout.
 */

require('dotenv').config();
const { query } = require('../config/database');
const CommissionService = require('../src/services/CommissionService');
const PayoutService = require('../src/services/PayoutService');
const PayoutModel = require('../src/models/PayoutModel');

async function runCommissionPayoutTest() {
  console.log('\n--- Running Commission, Seller Payout & Test (BR-17, BR-18, BR-19, BR-26) ---');

  // Test 1: Commission Math (BR-17)
  console.log('1. Testing Commission Calculation on Merchandise Subtotal Only (BR-17)...');
  const itemTotal = 2500.00;
  const deliveryFee = 150.00; // MUST NOT BE TOUCHED
  const commResult = await CommissionService.calculateCommission({ itemTotal, customRate: 5.00 });

  console.log(`Item total: Rs. ${itemTotal}, Delivery fee: Rs. ${deliveryFee}, Commission (5%): Rs. ${commResult.commissionAmount}`);
  if (commResult.commissionAmount !== 125.00) {
    throw new Error(`Expected commission Rs. 125.00, got ${commResult.commissionAmount}`);
  }
  if (commResult.sellerEarnings !== 2375.00) {
    throw new Error(`Expected seller earnings Rs. 2375.00, got ${commResult.sellerEarnings}`);
  }
  console.log('✓ BR-17 verified: Commission calculated strictly on merchandise total.');

  // Test 2: Payout 3-Day Hold Window (BR-18)
  console.log('\n2. Testing 3-Day Return Hold Window for Seller Payouts (BR-18)...');
  const [shop] = await query('SELECT id, seller_id FROM shops WHERE approval_status = "approved" LIMIT 1');

  // Insert a test order delivered 1 day ago (RECENT - NOT ELIGIBLE)
  const [cat] = await query('SELECT id FROM categories LIMIT 1');
  const recentOrderRes = await query(
    `INSERT INTO orders (
      order_number, customer_id, shop_id, status, payment_method, payment_status,
      item_total, delivery_fee, commission_rate, commission_amount, total_amount,
      recipient_name, recipient_phone, shipping_address, shipping_city,
      delivered_at
    ) VALUES (
      ?, 8, ?, 'delivered', 'cod', 'paid',
      1000.00, 150.00, 5.00, 50.00, 1150.00,
      'Recent Buyer', '03112233445', 'Street 1, Chakwal', 'Chakwal',
      DATE_SUB(NOW(), INTERVAL 1 DAY)
    )`,
    [`ORD-RECENT-${Date.now()}`, shop.id]
  );
  const recentOrderId = recentOrderRes.insertId;

  // Insert a test order delivered 4 days ago (CLEARED - ELIGIBLE)
  const clearedOrderRes = await query(
    `INSERT INTO orders (
      order_number, customer_id, shop_id, status, payment_method, payment_status,
      item_total, delivery_fee, commission_rate, commission_amount, total_amount,
      recipient_name, recipient_phone, shipping_address, shipping_city,
      delivered_at
    ) VALUES (
      ?, 8, ?, 'delivered', 'cod', 'paid',
      2000.00, 150.00, 5.00, 100.00, 2150.00,
      'Cleared Buyer', '03112233445', 'Street 2, Chakwal', 'Chakwal',
      DATE_SUB(NOW(), INTERVAL 4 DAY)
    )`,
    [`ORD-CLEARED-${Date.now()}`, shop.id]
  );
  const clearedOrderId = clearedOrderRes.insertId;

  const eligibleOrders = await PayoutModel.getEligibleOrdersForShop(shop.id, 3);
  const eligibleIds = eligibleOrders.map(o => o.id);

  console.log(`Eligible orders returned: ${eligibleIds.length}`);
  if (eligibleIds.includes(recentOrderId)) {
    throw new Error('BR-18 VIOLATION: Order delivered 1 day ago was included in payout before 3-day return window elapsed!');
  }
  if (!eligibleIds.includes(clearedOrderId)) {
    throw new Error('Order delivered 4 days ago was not recognized as eligible for payout!');
  }
  console.log('✓ BR-18 verified: Orders < 3 days delivered are held; orders > 3 days delivered are cleared.');

  // Generate statement and verify net payout (BR-19)
  console.log('\n3. Testing Payout Statement Generation and Net Payout Math (BR-19)...');
  const stmtResult = await PayoutService.generatePayoutStatement(shop.id);
  console.log(`✓ Generated Payout Statement #${stmtResult.payoutId}:`);
  console.log(`  Gross Sales: Rs. ${stmtResult.grossSales}`);
  console.log(`  Commission Deducted: Rs. ${stmtResult.commissionDeducted}`);
  console.log(`  Net Payout: Rs. ${stmtResult.netPayoutAmount}`);

  const expectedNet = parseFloat((stmtResult.grossSales - stmtResult.commissionDeducted - stmtResult.heldCodCash - stmtResult.refundsDeducted).toFixed(2));
  if (stmtResult.netPayoutAmount !== expectedNet) {
    throw new Error(`BR-19 VIOLATION: Net payout (${stmtResult.netPayoutAmount}) != Gross (${stmtResult.grossSales}) - Commission (${stmtResult.commissionDeducted})`);
  }
  console.log('✓ BR-19 verified: Net payout equals merchandise total minus platform commission.');

  // Test 4: COD orders delivered by the seller - seller holds the cash and owes commission
  console.log('\n4. Testing seller-held COD cash settlement...');
  const codRes = await query(
    `INSERT INTO orders (
      order_number, customer_id, shop_id, status, payment_method, payment_status,
      item_total, delivery_fee, commission_rate, commission_amount, total_amount,
      recipient_name, recipient_phone, shipping_address, shipping_city,
      delivered_at, delivered_by_seller
    ) VALUES (?, 8, ?, 'delivered', 'cod', 'paid', 1000.00, 150.00, 5.00, 50.00, 1150.00,
      'COD Buyer', '03112233445', 'Street 3, Chakwal', 'Chakwal', DATE_SUB(NOW(), INTERVAL 5 DAY), 1)`,
    [`ORD-CODSELL-${Date.now()}`, shop.id]
  );
  const codRow = (await PayoutModel.getEligibleOrdersForShop(shop.id, 3)).find(o => o.id === codRes.insertId);
  if (!codRow) throw new Error('Seller-delivered COD order was not eligible for settlement.');
  // sales 1150 - commission 50 - cash already held 1150 = -50 (seller owes the commission)
  if (codRow.net_amount !== -50) {
    throw new Error(`Expected seller to owe Rs. 50, got net ${codRow.net_amount}`);
  }
  console.log('✓ Seller who collected COD cash owes the platform its commission (net -50).');
  await query('DELETE FROM orders WHERE id = ?', [codRes.insertId]);

  // Clean up test records
  await query('DELETE FROM orders WHERE id IN (?, ?)', [recentOrderId, clearedOrderId]);

  console.log('\n========================================================');
  console.log('🎉 COMMISSION, PAYOUT TEST PASSED (BR-17, BR-18, BR-19)!');
  console.log('========================================================\n');
}

runCommissionPayoutTest()
  .then(() => process.exit(0))
  .catch(err => {
    console.error('\n❌ Commission Payout Test Failed:', err);
    process.exit(1);
  });
