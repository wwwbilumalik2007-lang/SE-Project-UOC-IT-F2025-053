/**
 * Email Notification Adapter (FR-38, NFR-10)
 * Sends electronic receipts, registration confirmations, and password reset codes.
 * Operates in console-mock mode in development for Rs. 0 cost.
 */

const INotificationAdapter = require('./INotificationAdapter');

class EmailAdapter extends INotificationAdapter {
  constructor() {
    super('email');
  }

  async send(recipientEmail, { subject, text, html }) {
    console.log(`\n========== [DISPATCH EMAIL NOTIFICATION] ==========`);
    console.log(`TO:      ${recipientEmail}`);
    console.log(`SUBJECT: ${subject}`);
    console.log(`BODY:    ${text || html}`);
    console.log(`===================================================\n`);
    return { success: true, timestamp: new Date() };
  }
}

module.exports = EmailAdapter;
