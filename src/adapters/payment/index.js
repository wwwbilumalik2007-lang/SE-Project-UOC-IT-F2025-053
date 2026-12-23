/**
 * Payment Adapter Factory (Phases 1 & 2)
 * Manages all payment provider adapters and checks Admin enabled switches (FR-43, BR-29).
 */

const CodAdapter = require('./CodAdapter');
const CardHostedAdapter = require('./CardHostedAdapter');
const MobileWalletAdapter = require('./MobileWalletAdapter');
const BankQrAdapter = require('./BankQrAdapter');
const StoreWalletAdapter = require('./StoreWalletAdapter');
const { PAYMENT_METHOD } = require('../../../config/constants');
const SettingModel = require('../../models/SettingModel');

const adapters = {
  [PAYMENT_METHOD.COD]: new CodAdapter(),
  [PAYMENT_METHOD.CARD]: new CardHostedAdapter(),
  [PAYMENT_METHOD.WALLET]: new MobileWalletAdapter(),
  [PAYMENT_METHOD.BANK_QR]: new BankQrAdapter(),
  [PAYMENT_METHOD.STORE_WALLET]: new StoreWalletAdapter()
};

function getPaymentAdapter(method = PAYMENT_METHOD.COD) {
  const adapter = adapters[method];
  if (!adapter) {
    throw new Error(`Unsupported payment method: ${method}`);
  }
  return adapter;
}

/**
 * Returns list of payment methods enabled by Admin in system_settings (FR-43)
 */
async function getActivePaymentMethods() {
  const settings = await SettingModel.getAll();
  const getSetting = (key, def = '1') => {
    const s = settings.find(item => item.setting_key === key);
    return s ? s.setting_value === '1' : def === '1';
  };

  const methods = [
    {
      key: PAYMENT_METHOD.COD,
      name: 'Cash on Delivery (COD)',
      description: 'Pay cash to the seller upon delivery (Subject to Rs. 25,000 limit & good standing)',
      enabled: getSetting('enable_cod', '1'),
      badge: 'Cash'
    },
    {
      key: PAYMENT_METHOD.CARD,
      name: 'Debit / Credit Card',
      description: 'Visa / Mastercard with 3-D Secure OTP verification',
      enabled: getSetting('enable_card', '1'),
      badge: 'Online'
    },
    {
      key: PAYMENT_METHOD.WALLET,
      name: 'Mobile Wallet (JazzCash / Easypaisa)',
      description: 'Pay instantly via your mobile account or app',
      enabled: getSetting('enable_wallet', '1'),
      badge: 'Online'
    },
    {
      key: PAYMENT_METHOD.BANK_QR,
      name: 'Bank Transfer & Raast QR',
      description: 'Instant settlement via Raast QR code or direct IBAN transfer',
      enabled: getSetting('enable_bank_qr', '1'),
      badge: 'Online'
    },
    {
      key: PAYMENT_METHOD.STORE_WALLET,
      name: 'Store Wallet Balance',
      description: 'Pay using pre-funded credits or instant refund balance',
      enabled: getSetting('enable_store_wallet', '1'),
      badge: 'Instant'
    }
  ];

  return methods;
}

module.exports = {
  getPaymentAdapter,
  getActivePaymentMethods
};
