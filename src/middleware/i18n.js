/**
 * Localization & i18n Middleware (FR-75, NFR-21)
 * Supports English and Urdu (Nastaliq RTL)
 */

const fs = require('fs');
const path = require('path');

function loadDictionaries() {
  try {
    const en = JSON.parse(fs.readFileSync(path.join(__dirname, '../locales/en.json'), 'utf8'));
    const ur = JSON.parse(fs.readFileSync(path.join(__dirname, '../locales/ur.json'), 'utf8'));
    return { en, ur };
  } catch (err) {
    return { en: {}, ur: {} };
  }
}

function i18nMiddleware(req, res, next) {
  if (req.query.lang && ['en', 'ur'].includes(req.query.lang)) {
    req.session.lang = req.query.lang;
  }

  let lang = req.session && req.session.lang;
  if (!lang && req.session && req.session.user && req.session.user.language) {
    lang = req.session.user.language;
    req.session.lang = lang;
  }
  if (!lang || !['en', 'ur'].includes(lang)) {
    lang = 'en';
  }

  const { en, ur } = loadDictionaries();
  const dict = lang === 'ur' ? ur : en;

  res.locals.currentLang = lang;
  res.locals.isRtl = lang === 'ur';

  res.locals.t = function(key, fallback = null) {
    if (dict && dict[key]) return dict[key];
    if (en && en[key]) return en[key];
    if (fallback !== null && fallback !== undefined) return fallback;
    return key;
  };
  res.locals.__ = res.locals.t;

  next();
}

module.exports = i18nMiddleware;