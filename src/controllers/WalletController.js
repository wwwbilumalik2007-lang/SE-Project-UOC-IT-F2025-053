/**
 * Wallet Controller
 * Customer wallet dashboard, top-up, and transaction statement (FR-49, BR-20)
 */

const WalletService = require('../services/WalletService');
const UserModel = require('../models/UserModel');

class WalletController {
  static async renderWallet(req, res) {
    if (!req.session.user) return res.redirect('/auth/login?redirect=/customer/wallet');

    try {
      const customerId = req.session.user.id;
      const wallet = await WalletService.getWallet(customerId);
      const transactions = await WalletService.getTransactions(customerId);

      res.render('customer/wallet', {
        title: 'My Store Wallet',
        balance: wallet ? parseFloat(wallet.balance).toFixed(2) : '0.00',
        transactions,
        success: req.query.success || null,
        error: req.query.error || null
      });
    } catch (err) {
      console.error('Wallet render error:', err);
      res.redirect('/catalog');
    }
  }

  static async handleTopUp(req, res) {
    if (!req.session.user) return res.redirect('/auth/login');

    const { amount } = req.body;
    try {
      const val = parseFloat(amount);
      if (isNaN(val) || val <= 0) {
        throw new Error('Please enter a valid top-up amount.');
      }

      await WalletService.topUp({
        userId: req.session.user.id,
        amount: val,
        referenceId: `TOPUP-${Date.now()}`
      });

      res.redirect('/customer/wallet?success=Funds+added+to+your+Store+Wallet+successfully.');
    } catch (err) {
      res.redirect(`/customer/wallet?error=${encodeURIComponent(err.message)}`);
    }
  }
}

module.exports = WalletController;
