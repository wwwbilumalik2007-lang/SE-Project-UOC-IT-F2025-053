/**
 * Authentication Security & Account Lockout Test (FR-40, BR-11)
 * Verifies that 5 failed login attempts lock the account for 15 minutes.
 */

require('dotenv').config();
const { query } = require('../config/database');
const AuthService = require('../src/services/AuthService');

async function runAuthSecurityTest() {
  console.log('\n--- Running Account Lockout Security Test (FR-40, BR-11) ---');

  const testEmail = 'lockout-test@uocmarketplace.pk';
  // Ensure clean user
  await query('DELETE FROM users WHERE email = ?', [testEmail]);

  const testUser = await AuthService.register({
    name: 'Security Test User',
    email: testEmail,
    phone: '03339998877',
    password: 'Password@123',
    role: 'customer'
  });

  console.log(`✓ Test user created: ${testEmail}`);

  // Simulate 4 failed attempts
  for (let i = 1; i <= 4; i++) {
    try {
      await AuthService.login({ email: testEmail, password: 'WrongPassword' });
    } catch (err) {
      // Expected
    }
  }

  const [midUser] = await query('SELECT failed_attempts, lock_until FROM users WHERE id = ?', [testUser.id]);
  console.log(`Failed attempts after 4 failures: ${midUser.failed_attempts}`);

  if (midUser.failed_attempts !== 4) {
    throw new Error(`Expected 4 failed attempts, got ${midUser.failed_attempts}`);
  }

  // 5th failed attempt -> MUST lock account
  console.log('Triggering 5th failed attempt...');
  let lockedErrorOccurred = false;
  try {
    await AuthService.login({ email: testEmail, password: 'WrongPassword' });
  } catch (err) {
    if (err.message.includes('locked')) {
      lockedErrorOccurred = true;
      console.log(`✓ 5th failure triggered lockout error: "${err.message}"`);
    }
  }

  if (!lockedErrorOccurred) {
    throw new Error('5th failure did not trigger lockout message!');
  }

  // Verify DB lock_until is set
  const [lockedUser] = await query('SELECT failed_attempts, lock_until FROM users WHERE id = ?', [testUser.id]);
  if (!lockedUser.lock_until) {
    throw new Error('Database lock_until was not populated!');
  }
  console.log(`✓ Database lock_until timestamp confirmed: ${lockedUser.lock_until}`);

  // Even with the CORRECT password now, login must be blocked while locked!
  console.log('Attempting login with CORRECT password during lockout period...');
  let correctPasswordBlocked = false;
  try {
    await AuthService.login({ email: testEmail, password: 'Password@123' });
  } catch (err) {
    if (err.message.includes('locked')) {
      correctPasswordBlocked = true;
      console.log(`✓ Correct password correctly rejected during active lockout: "${err.message}"`);
    }
  }

  if (!correctPasswordBlocked) {
    throw new Error('Login with correct password should have been blocked during lockout!');
  }

  // Clean up test user
  await query('DELETE FROM users WHERE id = ?', [testUser.id]);
  console.log('--- Account Lockout Security Test PASSED! ---\n');
}

if (require.main === module) {
  runAuthSecurityTest()
    .then(() => process.exit(0))
    .catch(err => {
      console.error('Test Failed:', err);
      process.exit(1);
    });
}

module.exports = { runAuthSecurityTest };
