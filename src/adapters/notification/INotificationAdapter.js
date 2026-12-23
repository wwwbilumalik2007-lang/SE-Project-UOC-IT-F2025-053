/**
 * Notification Provider Adapter Interface
 * Enforces unified notification contract across in-app, email, SMS, and push
 */

class INotificationAdapter {
  constructor(channel) {
    this.channel = channel;
  }

  async send(recipient, messageData) {
    throw new Error('send() must be implemented by adapter subclass');
  }
}

module.exports = INotificationAdapter;
