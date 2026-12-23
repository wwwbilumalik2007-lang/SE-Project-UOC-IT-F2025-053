/**
 * Login Security & Brute-Force Lockout Middleware
 * Enforces FR-40 & BR-11: 15-minute account lock after 5 failed login attempts
 */

const { query } = require('../../config/database');
const { LIMITS } = require('../../config/constants');

const MAX_FAILED = parseInt(process.env.MAX_FAILED_LOGIN_ATTEMPTS || '5', 10);
const LOCKOUT_MINUTES = parseInt(process.env.ACCOUNT_LOCKOUT_MINUTES || '15', 10);

/**
 * Checks if user is currently locked out
 * @param {string} email 
 * @returns {Promise<{ isLocked: boolean, remainingMinutes: number }>}
 */
async function checkLockout(email) {
  const users = await query('SELECT id, failed_attempts, lock_until FROM users WHERE email = ?', [email.trim().toLowerCase()]);
  if (!users.length) return { isLocked: false, remainingMinutes: 0 };

  const user = users[0];
  if (user.lock_until) {
    const lockUntilDate = new Date(user.lock_until);
    const now = new Date();
    if (lockUntilDate > now) {
      const remainingMinutes = Math.ceil((lockUntilDate.getTime() - now.getTime()) / (60 * 1000));
      return { isLocked: true, remainingMinutes };
    } else {
      // Lock has expired, reset failed attempts
      await query('UPDATE users SET failed_attempts = 0, lock_until = NULL WHERE id = ?', [user.id]);
    }
  }

  return { isLocked: false, remainingMinutes: 0 };
}

/**
 * Increments failed attempts and locks account if threshold reached
 * @param {string} email 
 * @returns {Promise<{ isNowLocked: boolean, attempts: number }>}
 */
async function recordFailedLogin(email) {
  const users = await query('SELECT id, failed_attempts FROM users WHERE email = ?', [email.trim().toLowerCase()]);
  if (!users.length) return { isNowLocked: false, attempts: 0 };

  const user = users[0];
  const newAttempts = (user.failed_attempts || 0) + 1;

  if (newAttempts >= MAX_FAILED) {
    await query(
      `UPDATE users 
       SET failed_attempts = ?, lock_until = DATE_ADD(NOW(), INTERVAL ? MINUTE) 
       WHERE id = ?`,
      [newAttempts, LOCKOUT_MINUTES, user.id]
    );
    return { isNowLocked: true, attempts: newAttempts };
  } else {
    await query('UPDATE users SET failed_attempts = ? WHERE id = ?', [newAttempts, user.id]);
    return { isNowLocked: false, attempts: newAttempts };
  }
}

/**
 * Clears failed attempts and lock status upon successful login
 * @param {number} userId 
 */
async function clearLockout(userId) {
  await query('UPDATE users SET failed_attempts = 0, lock_until = NULL, last_activity = NOW() WHERE id = ?', [userId]);
}

module.exports = {
  checkLockout,
  recordFailedLogin,
  clearLockout
};
