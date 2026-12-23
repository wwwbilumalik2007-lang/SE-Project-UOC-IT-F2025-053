/**
 * Authentication & Account Service
 * Handles registration, login with lockout (FR-40), password resets (FR-29), and audit trails
 */

const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const UserModel = require('../models/UserModel');
const AuditModel = require('../models/AuditModel');
const NotificationModel = require('../models/NotificationModel');
const { checkLockout, recordFailedLogin, clearLockout } = require('../middleware/loginSecurity');
const { getNotificationAdapter } = require('../adapters/notification');
const { query } = require('../../config/database');

class AuthService {
  /**
   * Register a new user
   */
  static async register({ name, email, phone, password, role = 'customer', language = 'en', ipAddress = null }) {
    // Check if email already registered
    const existingEmail = await UserModel.findByEmail(email);
    if (existingEmail) {
      throw new Error('An account with this email address already exists.');
    }

    // Check if phone already registered
    const existingPhone = await UserModel.findByPhone(phone);
    if (existingPhone) {
      throw new Error('An account with this phone number already exists.');
    }

    const salt = await bcrypt.genSalt(10);
    const password_hash = await bcrypt.hash(password, salt);

    const userId = await UserModel.create({
      name,
      email,
      phone,
      password_hash,
      role,
      language
    });

    // Audit log
    await AuditModel.log({
      userId,
      action: 'USER_REGISTERED',
      entityType: 'user',
      entityId: userId,
      ipAddress,
      details: { role, email }
    });

    // Send welcome notification
    await NotificationModel.create({
      userId,
      title: 'Welcome to Shopping Wopping!',
      message: `Your account (${role.toUpperCase()}) was created successfully. Welcome aboard!`,
      channel: 'app'
    });

    return await UserModel.findById(userId);
  }

  /**
   * Login user with brute force lockout check (FR-40, BR-11)
   */
  static async login({ email, password, ipAddress = null, userAgent = null }) {
    const trimmedEmail = email.trim().toLowerCase();

    // 1. Check account lockout status (FR-40)
    const lockout = await checkLockout(trimmedEmail);
    if (lockout.isLocked) {
      throw new Error(`Account temporarily locked due to 5 failed login attempts. Please try again in ${lockout.remainingMinutes} minute(s).`);
    }

    // 2. Fetch user
    const user = await UserModel.findByEmail(trimmedEmail);
    if (!user) {
      await recordFailedLogin(trimmedEmail);
      throw new Error('Invalid email or password.');
    }

    // 3. Check if account is blocked (BR-6)
    if (user.status === 'blocked') {
      throw new Error('Your account has been suspended by an administrator. Please contact support.');
    }

    // 4. Compare password hash
    const isMatch = await bcrypt.compare(password, user.password_hash);
    if (!isMatch) {
      const lockResult = await recordFailedLogin(trimmedEmail);
      if (lockResult.isNowLocked) {
        await AuditModel.log({
          userId: user.id,
          action: 'ACCOUNT_LOCKED_FAILED_LOGINS',
          entityType: 'user',
          entityId: user.id,
          ipAddress,
          userAgent,
          details: { attempts: lockResult.attempts }
        });
        throw new Error('Account temporarily locked for 15 minutes due to 5 consecutive failed login attempts.');
      }
      throw new Error('Invalid email or password.');
    }

    // 5. Successful login: clear lockout counters and update activity
    await clearLockout(user.id);

    await AuditModel.log({
      userId: user.id,
      action: 'USER_LOGIN_SUCCESS',
      entityType: 'user',
      entityId: user.id,
      ipAddress,
      userAgent,
      details: { role: user.role }
    });

    return user;
  }

  /**
   * Request password reset token (FR-29)
   */
  static async requestPasswordReset(email) {
    const user = await UserModel.findByEmail(email);
    if (!user) {
      // Don't disclose if email exists
      return { sent: true };
    }

    const resetToken = crypto.randomBytes(24).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(resetToken).digest('hex');
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1 hour validity

    await query(
      'INSERT INTO password_resets (user_id, token_hash, expires_at) VALUES (?, ?, ?)',
      [user.id, tokenHash, expiresAt]
    );

    const emailAdapter = getNotificationAdapter('email');
    await emailAdapter.send(user.email, {
      subject: 'Password Reset Request - Shopping Wopping',
      text: `Hello ${user.name},\n\nA password reset was requested for your account.\nUse the following token to reset your password: ${resetToken}\nOr visit: http://localhost:3000/auth/reset-password?token=${resetToken}\nThis token expires in 60 minutes.`
    });

    await AuditModel.log({
      userId: user.id,
      action: 'PASSWORD_RESET_REQUESTED',
      entityType: 'user',
      entityId: user.id
    });

    return { sent: true, token: resetToken };
  }

  /**
   * Reset password with valid token (FR-29)
   */
  static async resetPassword(token, newPassword) {
    const tokenHash = crypto.createHash('sha256').update(token.trim()).digest('hex');

    const rows = await query(
      `SELECT pr.*, u.id as user_id, u.email 
       FROM password_resets pr
       JOIN users u ON pr.user_id = u.id
       WHERE pr.token_hash = ? AND pr.used = 0 AND pr.expires_at > NOW()`,
      [tokenHash]
    );

    if (!rows.length) {
      throw new Error('Invalid or expired password reset token.');
    }

    const resetRecord = rows[0];
    const salt = await bcrypt.genSalt(10);
    const password_hash = await bcrypt.hash(newPassword, salt);

    await UserModel.updatePassword(resetRecord.user_id, password_hash);
    await query('UPDATE password_resets SET used = 1 WHERE id = ?', [resetRecord.id]);

    await AuditModel.log({
      userId: resetRecord.user_id,
      action: 'PASSWORD_RESET_COMPLETED',
      entityType: 'user',
      entityId: resetRecord.user_id
    });

    return { success: true };
  }
}

module.exports = AuthService;
