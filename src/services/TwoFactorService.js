/**
 * Two-Factor Authentication Service (FR-77)
 * Implements RFC 6238 Time-based One-Time Password (TOTP) standard
 * using native Node.js crypto module (Rs. 0 cost guarantee).
 */

const crypto = require('crypto');

const BASE32_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

class TwoFactorService {
  /**
   * Generate a random 16-character Base32 secret key
   */
  static generateSecret() {
    let secret = '';
    const bytes = crypto.randomBytes(10);
    for (let i = 0; i < 10; i++) {
      secret += BASE32_CHARS[bytes[i] % 32];
    }
    // Pad to 16 chars
    while (secret.length < 16) {
      secret += BASE32_CHARS[crypto.randomBytes(1)[0] % 32];
    }
    return secret;
  }

  /**
   * Decode Base32 string to Buffer
   */
  static base32ToBuffer(base32) {
    const cleanBase32 = base32.toUpperCase().replace(/=+$/, '');
    let bits = '';
    for (let i = 0; i < cleanBase32.length; i++) {
      const val = BASE32_CHARS.indexOf(cleanBase32.charAt(i));
      if (val === -1) continue;
      bits += val.toString(2).padStart(5, '0');
    }

    const bytes = [];
    for (let i = 0; i + 8 <= bits.length; i += 8) {
      bytes.push(parseInt(bits.substr(i, 8), 2));
    }
    return Buffer.from(bytes);
  }

  /**
   * Generate a 6-digit TOTP code for a given timestamp
   */
  static generateTotp(secret, timeStep) {
    const key = this.base32ToBuffer(secret);
    const timeBuffer = Buffer.alloc(8);
    timeBuffer.writeBigUInt64BE(BigInt(timeStep), 0);

    const hmac = crypto.createHmac('sha1', key);
    hmac.update(timeBuffer);
    const digest = hmac.digest();

    // Dynamic truncation (RFC 4226)
    const offset = digest[digest.length - 1] & 0xf;
    const binary =
      ((digest[offset] & 0x7f) << 24) |
      ((digest[offset + 1] & 0xff) << 16) |
      ((digest[offset + 2] & 0xff) << 8) |
      (digest[offset + 3] & 0xff);

    const code = (binary % 1000000).toString().padStart(6, '0');
    return code;
  }

  /**
   * Verify submitted 6-digit code with +/- 1 time-step drift tolerance (90s window)
   */
  static verifyToken(secret, token) {
    if (!secret || !token) return false;
    const cleanToken = token.trim();
    if (cleanToken.length !== 6 || isNaN(parseInt(cleanToken, 10))) return false;

    const currentStep = Math.floor(Date.now() / 1000 / 30);
    // Allow window of [-1, 0, 1] for network latency/time skew
    for (let step = currentStep - 1; step <= currentStep + 1; step++) {
      const expected = this.generateTotp(secret, step);
      if (expected === cleanToken) {
        return true;
      }
    }
    return false;
  }

  /**
   * Generate standard otpauth URL for Google Authenticator / Microsoft Authenticator
   */
  static getOtpAuthUrl(email, secret) {
    const issuer = encodeURIComponent('Shopping Wopping');
    const label = encodeURIComponent(`Shopping Wopping:${email}`);
    return `otpauth://totp/${label}?secret=${secret}&issuer=${issuer}&algorithm=SHA1&digits=6&period=30`;
  }
}

module.exports = TwoFactorService;