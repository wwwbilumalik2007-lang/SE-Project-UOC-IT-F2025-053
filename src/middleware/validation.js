/**
 * Input Validation & Sanitization Middleware
 * Enforces FR-41: Clear error messages for email format, positive price, whole-number quantity
 */

function isValidEmail(email) {
  if (!email || typeof email !== 'string') return false;
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email.trim());
}

/**
 * Strict Gmail validation helper
 * Enforces requirement: email must end with @gmail.com
 * Blocks typos like .con, .org, or non-gmail domains
 */
function isGmail(email) {
  if (!email || typeof email !== 'string') return false;
  const trimmed = email.trim().toLowerCase();
  return /^[a-zA-Z0-9._%+-]+@gmail\.com$/.test(trimmed);
}

/**
 * Validates email domain with user-friendly error messages
 * Catches typos like '.con' and blocks non-@gmail.com domains
 * Allows @uocmarketplace.pk for internal demo accounts and test runners when allowInternal=true
 */
function validateGmailAddress(email, { allowInternal = false } = {}) {
  if (!email || typeof email !== 'string') {
    return 'Please enter your email address.';
  }
  const trimmed = email.trim().toLowerCase();

  // Explicit check for typo '.con' (e.g. abc@gmail.con or user@domain.con)
  if (trimmed.endsWith('.con') || trimmed.includes('@gmail.con')) {
    return "Invalid email address: you entered '.con' at the end. Please enter a valid email ending with @gmail.com (e.g. abc@gmail.com).";
  }

  // If internal demo accounts allowed (e.g. for demo logins or seed tests)
  if (allowInternal && trimmed.endsWith('@uocmarketplace.pk')) {
    const internalRegex = /^[a-zA-Z0-9._%+-]+@uocmarketplace\.pk$/;
    if (internalRegex.test(trimmed)) return null;
  }

  // Strict check: must end with @gmail.com
  if (!trimmed.endsWith('@gmail.com')) {
    return 'Access restricted: Only email addresses ending with @gmail.com are allowed (e.g. abc@gmail.com). Other domains or typos like .con are not accepted.';
  }

  // Check valid Gmail username before @gmail.com
  const gmailRegex = /^[a-zA-Z0-9._%+-]+@gmail\.com$/;
  if (!gmailRegex.test(trimmed)) {
    return 'Please enter a valid Gmail address (e.g. abc@gmail.com).';
  }

  return null;
}

function isValidPhone(phone) {
  if (!phone || typeof phone !== 'string') return false;
  // Allows Pakistani numbers: e.g. 03001234567, +923001234567, 0300-1234567, or masked 03**-*******
  const cleaned = phone.replace(/[\s-]/g, '');
  return /^(\+92|0)?3[0-9*]{9}$/.test(cleaned);
}

function isPositiveNumber(val) {
  const num = parseFloat(val);
  return !isNaN(num) && num > 0;
}

function isWholeNumber(val) {
  const num = Number(val);
  return Number.isInteger(num) && num > 0;
}

function sanitizeText(str) {
  if (!str) return '';
  return String(str)
    .replace(/[<>]/g, '') // Strips HTML tags for basic XSS prevention
    .trim();
}

module.exports = {
  isValidEmail,
  isGmail,
  validateGmailAddress,
  isValidPhone,
  isPositiveNumber,
  isWholeNumber,
  sanitizeText
};
