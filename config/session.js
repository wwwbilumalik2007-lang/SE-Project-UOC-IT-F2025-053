/**
 * Session Configuration
 * Manages user sessions, cookies and security flags
 */

require('dotenv').config();
const session = require('express-session');

const sessionConfig = session({
  secret: process.env.SESSION_SECRET || 'uoc_group5_marketplace_default_secret_key',
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true, // Prevents XSS cookie access
    secure: process.env.NODE_ENV === 'production',
    maxAge: 24 * 60 * 60 * 1000, // 24 hours total session validity
    sameSite: 'lax'
  }
});

module.exports = sessionConfig;
