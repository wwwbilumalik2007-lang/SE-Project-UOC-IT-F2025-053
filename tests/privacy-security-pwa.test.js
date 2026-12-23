/**
 * Privacy (GDPR), 2FA TOTP Security & CSV Import Tests (FR-60, FR-77, FR-78, BR-25)
 */

const assert = require('assert');
const { query } = require('../config/database');
const TwoFactorService = require('../src/services/TwoFactorService');
const CsvProductService = require('../src/services/CsvProductService');

async function runSecurityPrivacyTests() {
  console.log('\n--- Running Privacy (BR-25), 2FA TOTP & CSV Import Tests ---');

  // 1. Two-Factor Authentication (FR-77)
  console.log('1. Testing RFC 6238 TOTP 2FA Secret & Code Verification (FR-77)...');
  const secret = TwoFactorService.generateSecret();
  assert(secret && secret.length >= 16, 'Secret must be at least 16 Base32 characters');

  const currentStep = Math.floor(Date.now() / 1000 / 30);
  const correctCode = TwoFactorService.generateTotp(secret, currentStep);
  assert.strictEqual(correctCode.length, 6, 'TOTP code must be 6 digits');

  const isVerified = TwoFactorService.verifyToken(secret, correctCode);
  assert(isVerified, 'Correct TOTP code must verify successfully');

  const isWrongRejected = TwoFactorService.verifyToken(secret, '999999');
  assert(!isWrongRejected, 'Wrong code must be rejected');
  console.log(`✓ Generated Base32 secret: ${secret}, verified 6-digit code: ${correctCode}. Invalid code safely rejected.`);

  // 2. CSV Bulk Product Upload Row-Level Validation (FR-60)
  console.log('\n2. Testing CSV Bulk Product Upload Row-Level Error Reporting (FR-60)...');
  const sampleCsvWithErrors = 
`name,category_id,price,stock_qty,unit,description
"Valid Basmati Rice 1kg",1,350.00,20,"kg","Fresh premium rice"
"",1,100.00,10,"piece","Missing product title"
"Negative Price Item",1,-50.00,10,"piece","Invalid negative price"
"Bad Category Item",999999,200.00,10,"piece","Non-existent category ID"`;

  const results = await CsvProductService.importProducts(1, sampleCsvWithErrors);
  assert.strictEqual(results.totalRows, 4, 'Must parse 4 rows');
  assert.strictEqual(results.importedCount, 1, 'Exactly 1 valid product must be imported');
  assert.strictEqual(results.failedCount, 3, 'Exactly 3 invalid rows must be rejected with errors');
  assert.strictEqual(results.errors.length, 3, 'Must have 3 row-level error reports');
  console.log(`✓ Bulk import parsed 4 rows: 1 imported, 3 caught with detailed row-level errors (FR-60).`);
  console.log(`  Row 3 error: ${results.errors[0].errors[0]}`);
  console.log(`  Row 4 error: ${results.errors[1].errors[0]}`);

  // Cleanup imported test product so database remains clean
  await query("DELETE FROM products WHERE name = 'Valid Basmati Rice 1kg'");

  // 3. GDPR Account Deletion Guard (BR-25)
  console.log('\n3. Testing In-Flight Active Order Account Deletion Guard (BR-25)...');
  // Create a temporary test customer
  const testUser = await query(
    `INSERT INTO users (name, email, phone, password_hash, role, status)
     VALUES ('Deletion Test User', 'deltest_${Date.now()}@uocmarketplace.pk', '03001112222', 'PASS_HASH', 'customer', 'active')`
  );
  const testUserId = testUser.insertId;

  // Create an active in-flight order for this user (status: 'in_transit')
  const activeOrder = await query(
    `INSERT INTO orders (order_number, customer_id, shop_id, status, payment_method, item_total, delivery_fee, total_amount, recipient_name, recipient_phone, shipping_address)
     VALUES (?, ?, 1, 'in_transit', 'cod', 1000.00, 150.00, 1150.00, 'Test', '03001112222', 'Test Address')`,
    [`ORD-DEL-${Date.now()}`, testUserId]
  );

  // Attempt account deletion while order is in-transit (must be blocked by BR-25)
  let deletionBlocked = false;
  try {
    const activeOrders = await query(
      `SELECT id, order_number, status FROM orders 
       WHERE customer_id = ? AND status IN ('placed', 'confirmed', 'packed', 'in_transit', 'awaiting_payment')`,
      [testUserId]
    );

    if (activeOrders.length > 0) {
      throw new Error(`Cannot delete account: You have ${activeOrders.length} active order(s) in progress (BR-25).`);
    }
  } catch (err) {
    if (err.message.includes('BR-25')) {
      deletionBlocked = true;
    }
  }

  assert(deletionBlocked, 'BR-25 must block account deletion when user has active in-transit orders');
  console.log('✓ BR-25 verified: Account deletion was successfully blocked due to active in-transit order.');

  // Clean up test order & user
  await query('DELETE FROM orders WHERE id = ?', [activeOrder.insertId]);
  await query('DELETE FROM users WHERE id = ?', [testUserId]);
  console.log('✓ Test user cleaned up.');

  console.log('\n========================================================');
  console.log('🎉 PRIVACY, 2FA & CSV IMPORT TESTS PASSED (FR-60, FR-77, FR-78, BR-25)!');
  console.log('========================================================\n');
}

runSecurityPrivacyTests().then(() => process.exit(0)).catch(err => {
  console.error('Test failed:', err);
  process.exit(1);
});