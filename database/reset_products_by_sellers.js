/**
 * Clear every product and re-add the latest products (database/my_products.csv) under real SELLER shops.
 *
 *   node database/reset_products_by_sellers.js            -> PREVIEW (changes nothing)
 *   node database/reset_products_by_sellers.js --apply    -> backs up the database, then does it
 *
 * The same thing can be done from the website: Admin -> All Products by Seller -> "Load latest products".
 * Settings (which seller owns which category, max products, skipped SKUs) are in src/services/LatestProductsService.js
 */
const { pool } = require('../config/database');
const { run } = require('../src/services/LatestProductsService');

run({ apply: process.argv.includes('--apply') })
  .then(r => { if (!r.ok) process.exitCode = 1; else if (!r.applied) console.log('Run again with --apply to do it.'); })
  .catch(e => { console.error('Failed:', e.message); process.exitCode = 1; })
  .finally(() => pool.end());
