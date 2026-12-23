/**
 * Replace the whole catalog with the latest products (database/my_products.csv),
 * each one added to the shop of the SELLER who owns that category.
 * Used by the admin page (Products -> "Load latest products") and by database/reset_products_by_sellers.js
 *
 * Steps (apply = true): back up database -> delete all old products (those that are part of an order are
 * hidden instead, so order history stays) -> add the new products through ProductModel.create (the same
 * code the seller "Add product" page uses) -> check that every product has a seller.
 */
const fs = require('fs');
const path = require('path');
const { pool, query } = require('../../config/database');
const ProductModel = require('../models/ProductModel');

// category in the CSV  ->  login email of the seller who owns those products
const SELLER_FOR_CATEGORY = {
  'Mobiles & Accessories': 'almadina@uocmarketplace.pk',      // Al-Madina Mobile & Accessories
  'Apparel & Footwear':    'sana.fashion@uocmarketplace.pk',  // Chakwal Fashion & Footwear House
  'Home Decor & Living':   'naveed.decor@cartaura.pk',        // Gulberg Home Decor & Essentials
  'Kitchen & Daily Essentials': 'naveed.decor@cartaura.pk'    // Gulberg Home Decor & Essentials
};

// Products NOT added because their picture does not match the name.
// MY-027.jpg is a sneaker photo but the product is "3D Wall Clock". Put a real wall-clock photo
// in public/images/my-products/MY-027.jpg, then delete 'MY-027' from this list.
const SKIP_SKUS = new Set(['MY-027']);

// Only the latest products are kept: at most this many, and only ones that have a picture.
const MAX_PRODUCTS = 40;

const DB_DIR = path.join(__dirname, '../../database');
const IMG_DIR = path.join(__dirname, '../../public/images/my-products');

function parseCsv(text) {
  const rows = [[]];
  let value = '', quoted = false;
  text = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch !== '"') value += ch;
      else if (text[i + 1] === '"') { value += '"'; i++; }
      else quoted = false;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') { rows.at(-1).push(value); value = ''; }
    else if (ch === '\n') { rows.at(-1).push(value); value = ''; rows.push([]); }
    else if (ch !== '\r') value += ch;
  }
  rows.at(-1).push(value);
  const [head, ...body] = rows.filter(r => r.some(v => v.trim()));
  return body.map(r => Object.fromEntries(head.map((h, i) => [h.trim(), (r[i] || '').trim()])));
}

function slugFor(name) {
  return name.toLowerCase().replace(/[^a-z0-9]/g, '-') + '-' + Math.floor(100 + Math.random() * 900);
}

/**
 * @param {{apply?: boolean}} opts
 * @returns {Promise<{ok: boolean, applied: boolean, lines: string[]}>}
 */
async function run({ apply = false } = {}) {
  const lines = [];
  const log = (m) => { lines.push(m); console.log(m); };
  try {
    const hasImage = p => p.image_file && fs.existsSync(path.join(IMG_DIR, p.image_file));
    // my_products.csv first, then (to reach up to MAX_PRODUCTS) more rows from all_products_backup.csv
    // that already have a picture in public/images/my-products/. Rows with no picture are never used.
    const items = parseCsv(fs.readFileSync(path.join(DB_DIR, 'my_products.csv'), 'utf8'))
      .filter(p => !SKIP_SKUS.has(p.sku.toUpperCase())).slice(0, MAX_PRODUCTS);
    const extraFile = path.join(DB_DIR, 'all_products_backup.csv');
    if (items.length < MAX_PRODUCTS && fs.existsSync(extraFile)) {
      const have = new Set(items.map(p => p.sku.toUpperCase()));
      for (const p of parseCsv(fs.readFileSync(extraFile, 'utf8'))) {
        if (items.length >= MAX_PRODUCTS) break;
        const k = p.sku.toUpperCase();
        if (!have.has(k) && !SKIP_SKUS.has(k) && hasImage(p) && SELLER_FOR_CATEGORY[p.category]) { items.push(p); have.add(k); }
      }
    }

    const categories = await query('SELECT id, name FROM categories WHERE is_active = 1');
    const catByName = n => categories.find(c => c.name.toLowerCase() === String(n).toLowerCase());

    // Resolve each seller's shop
    const shopByCategory = {};
    const problems = [];
    for (const [catName, email] of Object.entries(SELLER_FOR_CATEGORY)) {
      const rows = await query(
        `SELECT s.id AS shop_id, s.name AS shop_name, s.approval_status, u.status AS user_status
           FROM users u JOIN shops s ON s.seller_id = u.id
          WHERE u.email = ? AND u.role = 'seller'`, [email]);
      if (!rows.length) { problems.push(`No seller shop found for ${email} (${catName})`); continue; }
      if (rows[0].approval_status !== 'approved') problems.push(`Shop "${rows[0].shop_name}" is not approved (${catName})`);
      if (rows[0].user_status !== 'active') problems.push(`Seller ${email} is not active (${catName})`);
      shopByCategory[catName] = rows[0];
    }

    // Validate every CSV row
    const ready = [];
    items.forEach((p, i) => {
      const bad = [];
      const cat = catByName(p.category);
      const shop = shopByCategory[p.category];
      const price = Number(p.price), stock = Number(p.stock);
      if (!p.name) bad.push('name missing');
      if (!p.sku) bad.push('sku missing');
      if (!cat) bad.push(`unknown category "${p.category}"`);
      if (!shop) bad.push(`no seller mapped for category "${p.category}"`);
      if (!(price > 0)) bad.push('bad price');
      if (!Number.isInteger(stock) || stock < 0) bad.push('bad stock');
      if (!hasImage(p)) bad.push(`image not found "${p.image_file}" in public/images/my-products`);
      if (bad.length) return problems.push(`CSV row ${i + 2} (${p.sku || '?'}): ${bad.join(', ')}`);
      ready.push({ shop, cat, p, price, stock });
    });

    const [{ total }] = await query('SELECT COUNT(*) AS total FROM products');
    const [{ kept }] = await query('SELECT COUNT(DISTINCT product_id) AS kept FROM order_items');
    log(`Products in database now : ${total}`);
    log(`Linked to existing orders: ${kept} (these are hidden, not deleted, to keep order history)`);
    log(`Products to add          : ${ready.length}`);
    const perShop = {};
    ready.forEach(r => { perShop[r.shop.shop_name] = (perShop[r.shop.shop_name] || 0) + 1; });
    Object.entries(perShop).forEach(([n, c]) => log(`   ${c} -> ${n}`));

    if (problems.length) {
      log('\nSTOPPED, nothing was changed. Fix these first:\n - ' + problems.join('\n - '));
      return { ok: false, applied: false, lines };
    }
    if (!apply) {
      log('\nPREVIEW only. Nothing was changed.');
      return { ok: true, applied: false, lines };
    }

    // 1. Backup
    const { performBackup } = require('../../database/backup');
    const file = await performBackup();
    log('Backup saved' + (file ? ': ' + file : '.'));

    // 2. Remove products (hide the ones that are part of orders)
    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();
      await conn.execute('UPDATE products SET is_active = 0 WHERE id IN (SELECT product_id FROM order_items)');
      const [del] = await conn.execute('DELETE FROM products WHERE id NOT IN (SELECT product_id FROM order_items)');
      await conn.commit();
      log(`Deleted ${del.affectedRows} old products.`);
    } catch (e) {
      await conn.rollback();
      log('FAILED, nothing was deleted: ' + e.message);
      return { ok: false, applied: false, lines };
    } finally {
      conn.release();
    }

    // 3. Seller-added products (same model call as the seller "Add product" page)
    // A kept (hidden) old product may already use one of these SKUs: give the old one a new SKU.
    const csvSkus = ready.map(r => r.p.sku.toUpperCase());
    const clash = await query(`SELECT id, sku FROM products WHERE sku IN (${csvSkus.map(() => '?').join(',')})`, csvSkus);
    for (const c of clash) {
      await query('UPDATE products SET sku = ? WHERE id = ?', [`${c.sku}-OLD${c.id}`.slice(0, 60), c.id]);
      log(`Old hidden product #${c.id} had SKU ${c.sku}; renamed it so the seller product can use that SKU.`);
    }
    let added = 0;
    const failed = [];
    for (const r of ready) {
      const sku = r.p.sku.toUpperCase();
      try {
        await ProductModel.create({
          shop_id: r.shop.shop_id,
          category_id: r.cat.id,
          name: r.p.name,
          slug: slugFor(r.p.name),
          description: r.p.description,
          sku,
          price: r.price,
          stock_qty: r.stock,
          low_stock_threshold: 5,
          image_url: `/images/my-products/${r.p.image_file}`
        });
        added++;
      } catch (e) {
        failed.push(`${sku} (${r.p.name}): ${e.message}`);
      }
    }
    log(`Added ${added} of ${ready.length} products under seller shops.`);
    if (failed.length) log('These products FAILED to add:\n - ' + failed.join('\n - '));

    // 4. Check: every product must belong to a real seller account
    const orphans = await query(
      `SELECT COUNT(*) AS n FROM products p
         LEFT JOIN shops s ON s.id = p.shop_id
         LEFT JOIN users u ON u.id = s.seller_id AND u.role = 'seller'
        WHERE u.id IS NULL`);
    log(orphans[0].n === 0
      ? 'Check passed: every product has a seller.'
      : `WARNING: ${orphans[0].n} products have no seller account.`);
    const roster = await query(
      `SELECT u.name AS seller, u.email, s.name AS shop, COUNT(p.id) AS products
         FROM products p JOIN shops s ON s.id = p.shop_id JOIN users u ON u.id = s.seller_id
        WHERE p.is_active = 1 GROUP BY u.id, s.id ORDER BY products DESC`);
    log('\nSeller logins (password for these demo accounts: Password@123)');
    roster.forEach(r => log(`   ${r.products} products | ${r.seller} | ${r.email} | ${r.shop}`));
    return { ok: failed.length === 0 && orphans[0].n === 0, applied: true, lines };
  } catch (e) {
    log('ERROR: ' + e.message);
    return { ok: false, applied: false, lines };
  }
}

module.exports = { run, SELLER_FOR_CATEGORY, SKIP_SKUS, MAX_PRODUCTS };
