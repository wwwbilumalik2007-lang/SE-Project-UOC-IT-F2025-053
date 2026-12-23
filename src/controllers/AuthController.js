/**
 * Authentication Controller
 * Enforces FR-1, FR-28, FR-29, FR-39, FR-40
 */

const AuthService = require('../services/AuthService');
const { ROLES } = require('../../config/constants');
const { isValidEmail, validateGmailAddress } = require('../middleware/validation');
const { svg: afIcon } = require('../utils/authIcons');

// Render an auth view with the inline-icon helper always available
function renderAuth(res, view, data) {
  res.locals.afIcon = afIcon;
  return res.render(view, data);
}


// Role metadata for the "Who are you?" flow
const ROLE_META = {
  customer: { key: 'customer', accent: ['#f95c0b', '#ff8a4c'], ic: 'bag',    icon: '🛍️', label: 'Customer / Buyer',   short: 'Customer', blurb: 'Browse local shops, order and track deliveries.', head: ['Start', 'shopping.'], canRegister: true,  demoEmail: 'customer1@uocmarketplace.pk',
              perks: ['Local shops and honest prices', 'Cash on delivery available', 'Track every order'] },
  seller:   { key: 'seller',   accent: ['#2c3643', '#556273'], ic: 'store',  icon: '🏪', label: 'Seller / Shopkeeper', short: 'Seller',   blurb: 'List products, manage orders and see payouts.', head: ['Grow your', 'shop.'], canRegister: true,  demoEmail: 'pehlwan@uocmarketplace.pk',
              perks: ['Reach customers across Chakwal', 'Simple product and order tools', 'Clear, transparent payouts'] },
  admin:    { key: 'admin',    accent: ['#161616', '#facc15'], ic: 'shield', icon: '👑', label: 'Admin',               short: 'Admin',    blurb: 'Manage users, sellers, orders and settings.',   head: ['Run the', 'market.'], canRegister: false, demoEmail: 'admin@uocmarketplace.pk',
              perks: ['Manage users and sellers', 'Review orders, returns and disputes', 'Audit logs and platform settings'] }
};
// Query params that must survive the role-selection step
const CARRY_KEYS = ['redirect', 'expired', 'blocked', 'registered', 'loggedout', 'deleted', 'error'];
function carryParams(src) {
  const out = new URLSearchParams();
  CARRY_KEYS.forEach(k => {
    const v = src && src[k];
    if (typeof v !== 'string' || !v) return;
    if (k === 'redirect' && !v.startsWith('/')) return;   // only local redirects
    out.set(k, v);
  });
  return out;
}
function roleFrom(v) { return typeof v === 'string' && ROLE_META[v] ? ROLE_META[v] : null; }

class AuthController {
  // "Who are you?" page shown when someone clicks Sign in / Sign up
  static renderChooseRole(req, res) {
    if (req.session.user) {
      return AuthController.redirectRoleHome(req.session.user.role, res);
    }
    const mode = req.query.mode === 'register' ? 'register' : 'login';
    const carry = carryParams(req.query);
    const roles = Object.values(ROLE_META).filter(r => mode === 'login' || r.canRegister);
    const error = req.query.error || null;
    const expired = req.query.expired ? 'Your session expired due to 30 minutes of inactivity. Please log in again.' : null;
    const blocked = req.query.blocked ? 'Your account has been blocked by an administrator.' : null;
    renderAuth(res, 'auth/choose-role', {
      title: mode === 'register' ? 'Create Account' : 'Sign In',
      mode,
      roles,
      carry: Array.from(carry.entries()),
      error: error || expired || blocked,
      success: req.query.registered ? 'Account created successfully! Please sign in.' : null
    });
  }

  static renderLogin(req, res) {
    if (req.session.user) {
      return AuthController.redirectRoleHome(req.session.user.role, res);
    }
    const roleMeta = roleFrom(req.query.role);
    const carry = carryParams(req.query);
    if (!roleMeta) {
      // No role picked yet -> show the "Who are you?" page first
      carry.set('mode', 'login');
      return res.redirect('/auth/choose?' + carry.toString());
    }
    carry.delete('error'); carry.delete('expired'); carry.delete('blocked'); carry.delete('registered');
    const changeQs = new URLSearchParams(carryParams(req.query)); changeQs.set('mode', 'login');
    const error = req.query.error || null;
    const expired = req.query.expired ? 'Your session expired due to 30 minutes of inactivity. Please log in again.' : null;
    const blocked = req.query.blocked ? 'Your account has been blocked by an administrator.' : null;
    const redirect = req.query.redirect || '';

    renderAuth(res, 'auth/login', {
      title: 'Sign In',
      roleMeta,
      changeRoleUrl: '/auth/choose?' + changeQs.toString(),
      showDemoLogins: process.env.SHOW_DEMO_LOGINS !== 'false',
      error: error || expired || blocked,
      redirect,
      success: req.query.registered ? 'Account created successfully! Please sign in.' : null
    });
  }

  static async handleLogin(req, res) {
    const { email, password, redirect } = req.body;
    const roleMeta = roleFrom(req.body.role);
    try {
      if (!email || !password) {
        throw new Error('Please enter both email and password.');
      }

      // Validate email domain: restrict non-@gmail.com and reject .con typos (allowInternal allows demo seeds)
      const emailDomainError = validateGmailAddress(email, { allowInternal: true });
      if (emailDomainError) {
        throw new Error(emailDomainError);
      }

      const user = await AuthService.login({
        email,
        password,
        ipAddress: req.ip,
        userAgent: req.headers['user-agent']
      });

      // Role chosen on the "Who are you?" page must match the account's role
      if (roleMeta && user.role !== roleMeta.key) {
        throw new Error(`This account is not registered as ${roleMeta.short}. Please go back and choose the correct role.`);
      }

      // Check if 2FA is enabled (FR-77)
      if (user.two_factor_enabled && user.two_factor_secret) {
        req.session.pending2fa = {
          user,
          redirect: redirect || null
        };
        return res.redirect('/auth/2fa/verify');
      }

      // Set user session
      req.session.user = {
        id: user.id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role,
        language: user.language,
        two_factor_enabled: user.two_factor_enabled || 0
      };
      req.session.lastActivity = Date.now();

      if (redirect && redirect.startsWith('/')) {
        return res.redirect(redirect);
      }

      return AuthController.redirectRoleHome(user.role, res);
    } catch (err) {
      const changeQs = new URLSearchParams(); changeQs.set('mode', 'login');
      if (redirect && redirect.startsWith('/')) changeQs.set('redirect', redirect);
      return renderAuth(res, 'auth/login', {
        title: 'Sign In',
        roleMeta,
        changeRoleUrl: '/auth/choose?' + changeQs.toString(),
        showDemoLogins: process.env.SHOW_DEMO_LOGINS !== 'false',
        error: err.message,
        redirect: redirect || '',
        success: null
      });
    }
  }

  static renderRegister(req, res) {
    if (req.session.user) {
      return AuthController.redirectRoleHome(req.session.user.role, res);
    }
    const roleMeta = roleFrom(req.query.role);
    if (!roleMeta || !roleMeta.canRegister) {
      // Admins cannot self-register; no role yet -> show the picker
      const carry = carryParams(req.query); carry.set('mode', 'register');
      return res.redirect('/auth/choose?' + carry.toString());
    }
    renderAuth(res, 'auth/register', {
      title: 'Create Account',
      error: null,
      roles: ROLES,
      roleMeta,
      form: { role: roleMeta.key }
    });
  }

  static async handleRegister(req, res) {
    const { name, email, phone, password, confirmPassword, role } = req.body;
    try {
      if (!name || !email || !phone || !password) {
        throw new Error('All fields are required.');
      }
      // Strict Gmail validation for registration (disallows non-@gmail.com and blocks .con typos)
      const emailDomainError = validateGmailAddress(email, { allowInternal: false });
      if (emailDomainError) {
        throw new Error(emailDomainError);
      }
      if (password.length < 6) {
        throw new Error('Password must be at least 6 characters long.');
      }
      if (password !== confirmPassword) {
        throw new Error('Passwords do not match.');
      }

      // Customer or Seller registration (Admins are onboarding managed)
      const allowedRoles = [ROLES.CUSTOMER, ROLES.SELLER];
      const selectedRole = allowedRoles.includes(role) ? role : ROLES.CUSTOMER;

      const newUser = await AuthService.register({
        name,
        email,
        phone,
        password,
        role: selectedRole,
        ipAddress: req.ip
      });

      // If registered as seller, create default pending shop
      if (selectedRole === ROLES.SELLER) {
        const ShopModel = require('../models/ShopModel');
        const slug = name.toLowerCase().replace(/[^a-z0-9]/g, '-') + '-' + Math.floor(100 + Math.random() * 900);
        await ShopModel.create({
          seller_id: newUser.id,
          name: `${name}'s Store`,
          slug,
          description: 'Local shop in Chakwal marketplace.',
          address: 'Chakwal City',
          phone
        });
      }

      return res.redirect('/auth/login?registered=1&role=' + selectedRole);
    } catch (err) {
      // Keep non-sensitive fields so the user doesn't retype them; never echo passwords back.
      const rm = roleFrom(role) && roleFrom(role).canRegister ? roleFrom(role) : ROLE_META.customer;
      return renderAuth(res, 'auth/register', {
        title: 'Create Account',
        error: err.message,
        roles: ROLES,
        roleMeta: rm,
        form: { name: name || '', email: email || '', phone: phone || '', role: role || 'customer' }
      });
    }
  }

  static logout(req, res) {
    req.session.destroy(err => {
      if (err) console.error('Logout session destruction error:', err);
      res.redirect('/auth/login?loggedout=1');
    });
  }

  static renderForgotPassword(req, res) {
    renderAuth(res, 'auth/forgot-password', {
      title: 'Reset Password',
      error: null,
      success: null
    });
  }

  static async handleForgotPassword(req, res) {
    const { email } = req.body;
    try {
      const emailDomainError = validateGmailAddress(email, { allowInternal: true });
      if (emailDomainError) {
        throw new Error(emailDomainError);
      }
      const result = await AuthService.requestPasswordReset(email);
      renderAuth(res, 'auth/forgot-password', {
        title: 'Reset Password',
        error: null,
        success: 'If an account exists with that email, a password reset link has been dispatched to your email address (and logged in the server console).'
      });
    } catch (err) {
      renderAuth(res, 'auth/forgot-password', {
        title: 'Reset Password',
        error: err.message,
        success: null
      });
    }
  }

  static renderResetPassword(req, res) {
    const token = req.query.token || '';
    renderAuth(res, 'auth/reset-password', {
      title: 'Set New Password',
      token,
      error: null,
      success: null
    });
  }

  static async handleResetPassword(req, res) {
    const { token, password, confirmPassword } = req.body;
    try {
      if (!token) throw new Error('Password reset token is missing.');
      if (!password || password.length < 6) throw new Error('Password must be at least 6 characters long.');
      if (password !== confirmPassword) throw new Error('Passwords do not match.');

      await AuthService.resetPassword(token, password);
      renderAuth(res, 'auth/reset-password', {
        title: 'Set New Password',
        token: '',
        error: null,
        success: 'Password reset successfully! You may now sign in with your new password.'
      });
    } catch (err) {
      renderAuth(res, 'auth/reset-password', {
        title: 'Set New Password',
        token,
        error: err.message,
        success: null
      });
    }
  }

  static redirectRoleHome(role, res) {
    switch (role) {
      case ROLES.ADMIN:
        return res.redirect('/admin/dashboard');
      case ROLES.SELLER:
        return res.redirect('/seller/dashboard');
      case ROLES.CUSTOMER:
      default:
        return res.redirect('/catalog');
    }
  }

  /**
   * Two-Factor Authentication Setup & Verification (FR-77)
   */
  static async render2faSetup(req, res) {
    if (!req.session.user) return res.redirect('/auth/login');
    const TwoFactorService = require('../services/TwoFactorService');
    const UserModel = require('../models/UserModel');
    const user = await UserModel.findById(req.session.user.id);
    const secret = TwoFactorService.generateSecret();
    renderAuth(res, 'auth/2fa-setup', {
      title: 'Two-Factor Authentication Setup',
      user,
      secret,
      error: req.query.error || null
    });
  }

  static async handleEnable2fa(req, res) {
    if (!req.session.user) return res.redirect('/auth/login');
    const { secret, code } = req.body;
    const TwoFactorService = require('../services/TwoFactorService');
    const { query } = require('../../config/database');

    const isValid = TwoFactorService.verifyToken(secret, code);
    if (!isValid) {
      return res.redirect('/auth/2fa/setup?error=Invalid+6-digit+code.+Please+try+again.');
    }

    await query('UPDATE users SET two_factor_enabled = 1, two_factor_secret = ? WHERE id = ?', [secret, req.session.user.id]);
    req.session.user.two_factor_enabled = 1;
    res.redirect('/customer/profile?2fa_enabled=1');
  }

  static async handleDisable2fa(req, res) {
    if (!req.session.user) return res.redirect('/auth/login');
    const { query } = require('../../config/database');
    await query('UPDATE users SET two_factor_enabled = 0, two_factor_secret = NULL WHERE id = ?', [req.session.user.id]);
    req.session.user.two_factor_enabled = 0;
    res.redirect('/customer/profile?2fa_disabled=1');
  }

  static render2faVerify(req, res) {
    if (!req.session.pending2fa) return res.redirect('/auth/login');
    renderAuth(res, 'auth/2fa-verify', {
      title: 'Two-Factor Verification',
      error: req.query.error || null
    });
  }

  static async handle2faVerify(req, res) {
    if (!req.session.pending2fa) return res.redirect('/auth/login');
    const { code } = req.body;
    const { user, redirect } = req.session.pending2fa;
    const TwoFactorService = require('../services/TwoFactorService');

    const isValid = TwoFactorService.verifyToken(user.two_factor_secret, code);
    if (!isValid) {
      return res.redirect('/auth/2fa/verify?error=Invalid+authenticator+code.+Please+try+again.');
    }

    delete req.session.pending2fa;
    req.session.user = {
      id: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      role: user.role,
      language: user.language,
      two_factor_enabled: 1
    };
    req.session.lastActivity = Date.now();

    if (redirect && redirect.startsWith('/')) {
      return res.redirect(redirect);
    }
    return AuthController.redirectRoleHome(user.role, res);
  }

  /**
   * Google OAuth 2.0 (FR-77)
   */
  static handleGoogleLogin(req, res) {
    renderAuth(res, 'auth/google-consent', {
      title: 'Sign in with Google Sandbox',
      email: 'test.google.user@gmail.com',
      name: 'Google Customer (Sandbox)'
    });
  }

  static async handleGoogleCallback(req, res) {
    const { google_email, google_name, google_id } = req.body;
    const { query } = require('../../config/database');
    const UserModel = require('../models/UserModel');
    const email = google_email || 'google.user@marketplace.local';
    const name = google_name || 'Google User';
    const gid = google_id || 'goog_' + Date.now();

    let user = await UserModel.findByEmail(email);
    if (!user) {
      const [resIns] = await query(
        `INSERT INTO users (name, email, phone, password_hash, role, status, google_id)
         VALUES (?, ?, '03000000000', 'GOOGLE_OAUTH_USER', 'customer', 'active', ?)`,
        [name, email, gid]
      );
      user = await UserModel.findById(resIns.insertId);
    }

    req.session.user = {
      id: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      role: user.role,
      language: user.language || 'en'
    };
    req.session.lastActivity = Date.now();
    res.redirect('/catalog');
  }
}

module.exports = AuthController;
