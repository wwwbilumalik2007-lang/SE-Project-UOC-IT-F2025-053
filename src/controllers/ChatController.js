/**
 * Buyer-Seller Chat & Dispute Controller (FR-63, FR-64, BR-23)
 */

const ChatModel = require('../models/ChatModel');
const OrderModel = require('../models/OrderModel');
const ShopModel = require('../models/ShopModel');
const UserModel = require('../models/UserModel');

class ChatController {
  /**
   * View all active chat threads for current logged-in user
   */
  static async renderInbox(req, res) {
    if (!req.session.user) return res.redirect('/auth/login?redirect=/chat');
    try {
      const threads = await ChatModel.getUserThreads(req.session.user.id);
      res.render('chat/threads', {
        title: 'Messages & Dispute Threads',
        threads
      });
    } catch (err) {
      console.error('Chat inbox error:', err);
      res.redirect('/catalog');
    }
  }

  /**
   * Open chat regarding a specific order
   */
  static async renderOrderChat(req, res) {
    if (!req.session.user) return res.redirect('/auth/login');
    try {
      const order = await OrderModel.findById(req.params.orderId);
      if (!order) {
        return res.status(404).render('partials/error-page', {
          title: 'Order Not Found',
          statusCode: 404,
          message: 'The requested order could not be located.'
        });
      }

      const currentUserId = req.session.user.id;
      let counterpartId = null;
      let counterpartName = '';

      if (currentUserId === order.customer_id) {
        // Current user is customer -> counterpart is shop owner
        const shop = await ShopModel.findById(order.shop_id);
        if (!shop) throw new Error('Shop owner could not be determined.');
        counterpartId = shop.seller_id;
        counterpartName = `${shop.name} (Seller)`;
      } else {
        // Current user is seller -> counterpart is customer
        counterpartId = order.customer_id;
        counterpartName = `${order.customer_name} (Customer)`;
      }

      await ChatModel.markAsRead(currentUserId, counterpartId, order.id);
      const messages = await ChatModel.getConversation(currentUserId, counterpartId, order.id);

      res.render('chat/conversation', {
        title: `Chat — Order #${order.order_number}`,
        order,
        counterpart: { id: counterpartId, name: counterpartName },
        messages,
        currentUserId
      });
    } catch (err) {
      console.error('Order chat error:', err.message);
      res.redirect('/chat');
    }
  }

  /**
   * Open inquiry chat with a shop seller
   */
  static async renderShopChat(req, res) {
    if (!req.session.user) return res.redirect('/auth/login');
    try {
      const shop = await ShopModel.findById(req.params.shopId);
      if (!shop) throw new Error('Shop not found.');

      const currentUserId = req.session.user.id;
      const counterpartId = shop.seller_id;

      if (currentUserId === counterpartId) {
        return res.redirect('/chat'); // cannot chat with oneself
      }

      await ChatModel.markAsRead(currentUserId, counterpartId);
      const messages = await ChatModel.getConversation(currentUserId, counterpartId);

      res.render('chat/conversation', {
        title: `Chat with ${shop.name}`,
        order: null,
        counterpart: { id: counterpartId, name: `${shop.name} (Merchant)` },
        messages,
        currentUserId
      });
    } catch (err) {
      console.error('Shop chat error:', err.message);
      res.redirect('/catalog');
    }
  }

  /**
   * Open conversation with a specific user
   */
  static async renderConversation(req, res) {
    if (!req.session.user) return res.redirect('/auth/login');
    try {
      const counterpartId = parseInt(req.params.userId, 10);
      const currentUserId = req.session.user.id;
      const orderId = req.query.order ? parseInt(req.query.order, 10) : null;

      const counterpartUser = await UserModel.findById(counterpartId);
      if (!counterpartUser) throw new Error('User not found.');

      await ChatModel.markAsRead(currentUserId, counterpartId, orderId);
      const messages = await ChatModel.getConversation(currentUserId, counterpartId, orderId);

      let order = null;
      if (orderId) {
        order = await OrderModel.findById(orderId);
      }

      res.render('chat/conversation', {
        title: `Chat with ${counterpartUser.name}`,
        order,
        counterpart: { id: counterpartId, name: counterpartUser.name },
        messages,
        currentUserId
      });
    } catch (err) {
      console.error('Conversation render error:', err.message);
      res.redirect('/chat');
    }
  }

  /**
   * Handle sending a message
   */
  static async handleSendMessage(req, res) {
    if (!req.session.user) return res.status(401).json({ error: 'Unauthorized' });

    const { receiver_id, order_id, product_id, message } = req.body;
    try {
      await ChatModel.sendMessage({
        senderId: req.session.user.id,
        receiverId: parseInt(receiver_id, 10),
        orderId: order_id ? parseInt(order_id, 10) : null,
        productId: product_id ? parseInt(product_id, 10) : null,
        message
      });

      if (req.xhr || req.headers.accept?.includes('application/json')) {
        return res.json({ success: true });
      }

      const referer = req.get('Referer') || '/chat';
      res.redirect(referer);
    } catch (err) {
      if (req.xhr || req.headers.accept?.includes('application/json')) {
        return res.status(400).json({ error: err.message });
      }
      res.redirect('/chat?error=' + encodeURIComponent(err.message));
    }
  }

  /**
   * Admin Disputes & Threads Moderation View (FR-64)
   */
  static async renderAdminDisputes(req, res) {
    try {
      const threads = await ChatModel.getAllDisputeThreads();
      res.render('admin/disputes', {
        title: 'Dispute & Communication Moderation',
        threads
      });
    } catch (err) {
      console.error('Admin disputes error:', err);
      res.redirect('/admin/dashboard');
    }
  }
}

module.exports = ChatController;