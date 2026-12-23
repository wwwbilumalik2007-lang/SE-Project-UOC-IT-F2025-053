/**
 * Coupon & Loyalty Points Automation Test (BR-19, BR-22, FR-56, FR-62)
 */

const assert = require('assert');
const { query } = require('../config/database');
const CouponService = require('../src/services/CouponService');
const LoyaltyService = require('../src/services/LoyaltyService');

async function runCouponLoyaltyTests() {
  console.log('\n--- Running Coupon & Loyalty Points Test (BR-19, BR-22, FR-56, FR-62) ---');

  // 1. Test Coupon Rules (BR-19)
  console.log('1. Testing Coupon Validation & Non-Negative Discount Guard (BR-19)...');
  
  // Create test coupon
  const testCode = `TESTPROMO_${Date.now()}`;
  await query(
    `INSERT INTO coupons (code, discount_type, discount_value, min_order_amount, max_discount_amount, is_active, expiry_date)
     VALUES (?, 'percent', 20.00, 1000.00, 500.00, 1, DATE_ADD(NOW(), INTERVAL 7 DAY))`,
    [testCode]
  );

  // A. Fails on order below min_order_amount
  let belowMinError = null;
  try {
    await CouponService.validateCoupon({
      code: testCode,
      customerId: 4,
      subtotal: 800.00
    });
  } catch (err) {
    belowMinError = err.message;
  }
  assert(belowMinError && belowMinError.includes('Minimum order amount of Rs. 1000.00 is required'), 'Coupon should enforce min order');
  console.log('✓ Min order requirement successfully enforced.');

  // B. Successfully applies 20% discount on Rs. 2000 order
  const validResult = await CouponService.validateCoupon({
    code: testCode,
    customerId: 4,
    subtotal: 2000.00
  });
  assert.strictEqual(validResult.discountAmount, 400.00, '20% of 2000 is 400');
  assert.strictEqual(validResult.newSubtotal, 1600.00, 'Subtotal should be 1600');
  console.log(`✓ 20% coupon applied: Rs. ${validResult.discountAmount} discount on Rs. 2000 order.`);

  // C. Max discount cap enforcement
  const cappedResult = await CouponService.validateCoupon({
    code: testCode,
    customerId: 4,
    subtotal: 5000.00
  });
  assert.strictEqual(cappedResult.discountAmount, 500.00, 'Discount must be capped at max Rs. 500');
  console.log(`✓ Max discount cap of Rs. 500 successfully enforced on Rs. 5000 order.`);

  // 2. Test Loyalty Points Rules (BR-22)
  console.log('\n2. Testing Loyalty Points Accrual & Max 20% Redemption Cap (BR-22)...');
  
  // Award points: 1 pt per Rs. 100
  const customerId = 4;
  const orders = await query('SELECT id FROM orders LIMIT 1');
  const validOrderId = orders.length > 0 ? orders[0].id : null;
  await LoyaltyService.awardPointsForOrder({
    customerId,
    orderId: validOrderId,
    itemTotal: 3500.00
  });

  const account = await LoyaltyService.getAccount(customerId);
  assert(account.points_balance >= 35, 'Customer should have at least 35 points awarded for Rs. 3500');
  console.log(`✓ Awarded 35 loyalty points for Rs. 3500 delivered order items (1 pt per Rs. 100).`);

  // Max 20% discount cap at checkout: On Rs. 100 order, max discount is 20% = Rs. 20 (20 pts)
  // Customer requests 30 points (within available balance), but redemption must be capped to 20 points (20% of subtotal)
  const redemptionCalc = await LoyaltyService.calculateRedemption({
    customerId,
    requestedPoints: 30,
    subtotal: 100.00
  });
  assert.strictEqual(redemptionCalc.pointsRedeemed, 20, 'Points redeemed cannot exceed 20% of order subtotal (BR-22)');
  console.log(`✓ BR-22 20% subtotal discount ceiling verified: Customer requested 30 pts on Rs. 100 order, capped to ${redemptionCalc.pointsRedeemed} pts (Rs. ${redemptionCalc.discountAmount}).`);

  console.log('\n========================================================');
  console.log('🎉 COUPON & LOYALTY POINTS TESTS PASSED (BR-19, BR-22)!');
  console.log('========================================================\n');
}

runCouponLoyaltyTests().then(() => process.exit(0)).catch(err => {
  console.error('Test failed:', err);
  process.exit(1);
});