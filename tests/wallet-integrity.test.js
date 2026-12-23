/**
 * Store Wallet Integrity & Double-Entry Accounting Test (FR-49, BR-20)
 * Verifies that:
 * 1. Wallet balance can NEVER fall below zero (BR-20).
 * 2. Top-ups, order payments, and refunds maintain atomic ledger consistency.
 * 3. Every transaction records double-entry balance_after.
 */

require('dotenv').config();
const { query } = require('../config/database');
const WalletService = require('../src/services/WalletService');
const WalletModel = require('../src/models/WalletModel');

async function runWalletIntegrityTest() {
  console.log('\n--- Running Store Wallet Integrity Test (FR-49, BR-20) ---');

  // Customer ID 8 from seed
  const customerId = 8;

  // 1. Fetch current wallet balance or create
  const wallet = await WalletModel.getOrCreate(customerId);
  const startingBalance = parseFloat(wallet.balance);
  console.log(`Starting wallet balance: Rs. ${startingBalance.toFixed(2)}`);

  // 2. Test Top-Up
  const topUpAmount = 1000.00;
  console.log(`Adding top-up (+Rs. ${topUpAmount.toFixed(2)})...`);
  const topUpResult = await WalletService.topUp({
    userId: customerId,
    amount: topUpAmount,
    referenceId: `TEST-TOPUP-${Date.now()}`
  });

  const balanceAfterTopUp = parseFloat(topUpResult.newBalance);
  const expectedAfterTopUp = parseFloat((startingBalance + topUpAmount).toFixed(2));
  console.log(`✓ Balance after top-up: Rs. ${balanceAfterTopUp.toFixed(2)} (expected: ${expectedAfterTopUp})`);
  if (balanceAfterTopUp !== expectedAfterTopUp) {
    throw new Error(`Top-up calculation mismatch! Expected ${expectedAfterTopUp}, got ${balanceAfterTopUp}`);
  }

  // 3. Test Valid Debit (Order Payment)
  const debitAmount = 400.00;
  console.log(`Debiting wallet for order (-Rs. ${debitAmount.toFixed(2)})...`);
  const debitResult = await WalletService.debit({
    userId: customerId,
    amount: debitAmount,
    referenceId: `TEST-ORDER-${Date.now()}`,
    description: 'Test purchase deduction'
  });

  const balanceAfterDebit = parseFloat(debitResult.newBalance);
  const expectedAfterDebit = parseFloat((balanceAfterTopUp - debitAmount).toFixed(2));
  console.log(`✓ Balance after debit: Rs. ${balanceAfterDebit.toFixed(2)} (expected: ${expectedAfterDebit})`);
  if (balanceAfterDebit !== expectedAfterDebit) {
    throw new Error(`Debit calculation mismatch! Expected ${expectedAfterDebit}, got ${balanceAfterDebit}`);
  }

  // 4. Test BR-20 Non-Negative Balance Enforcement
  const excessiveAmount = balanceAfterDebit + 500.00;
  console.log(`Attempting illegal overdraft of Rs. ${excessiveAmount.toFixed(2)} (Balance is only Rs. ${balanceAfterDebit.toFixed(2)})...`);

  let overdraftBlocked = false;
  try {
    await WalletService.debit({
      userId: customerId,
      amount: excessiveAmount,
      referenceId: 'ILLEGAL-OVERDRAFT'
    });
  } catch (err) {
    overdraftBlocked = true;
    console.log(`✓ Overdraft blocked as expected (BR-20): "${err.message}"`);
  }

  if (!overdraftBlocked) {
    throw new Error('CRITICAL BR-20 VIOLATION: Wallet allowed negative balance / overdraft!');
  }

  // Check balance remained strictly unchanged
  const currentWallet = await WalletService.getWallet(customerId);
  if (parseFloat(currentWallet.balance) !== balanceAfterDebit) {
    throw new Error('Wallet balance was corrupted during blocked overdraft attempt!');
  }
  console.log('✓ Wallet balance remained secure and non-negative.');

  // 5. Test Refund Credit
  const refundAmount = 250.00;
  console.log(`Testing refund credit (+Rs. ${refundAmount.toFixed(2)})...`);
  const creditResult = await WalletService.credit({
    userId: customerId,
    amount: refundAmount,
    referenceId: `TEST-REFUND-${Date.now()}`,
    description: 'Refund for returned item'
  });

  const balanceAfterRefund = parseFloat(creditResult.newBalance);
  const expectedAfterRefund = parseFloat((balanceAfterDebit + refundAmount).toFixed(2));
  console.log(`✓ Balance after refund: Rs. ${balanceAfterRefund.toFixed(2)} (expected: ${expectedAfterRefund})`);
  if (balanceAfterRefund !== expectedAfterRefund) {
    throw new Error(`Refund credit mismatch! Expected ${expectedAfterRefund}, got ${balanceAfterRefund}`);
  }

  // 6. Verify Transaction Ledger History
  const recentTransactions = await WalletService.getTransactions(customerId, 5);
  console.log(`✓ Retrieved ${recentTransactions.length} recent ledger transactions.`);
  const latestTx = recentTransactions[0];
  if (parseFloat(latestTx.balance_after) !== balanceAfterRefund) {
    throw new Error(`Double-entry balance_after (${latestTx.balance_after}) did not match actual wallet balance (${balanceAfterRefund})!`);
  }
  console.log('✓ Double-entry bookkeeping consistency verified.');

  console.log('\n========================================================');
  console.log('🎉 STORE WALLET INTEGRITY TEST PASSED (FR-49, BR-20)!');
  console.log('========================================================\n');
}

runWalletIntegrityTest()
  .then(() => process.exit(0))
  .catch(err => {
    console.error('\n❌ Wallet Integrity Test Failed:', err);
    process.exit(1);
  });
