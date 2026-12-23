/**
 * Notification Adapter Factory
 */

const EmailAdapter = require('./EmailAdapter');

const adapters = {
  email: new EmailAdapter()
  // Phase 3 ready for: sms: new SmsAdapter(), push: new PushAdapter()
};

function getNotificationAdapter(channel = 'email') {
  return adapters[channel] || adapters.email;
}

module.exports = {
  getNotificationAdapter
};
