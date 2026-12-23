// Imports database/my_products.csv. Run: node database/import_my_products.js
const fs = require('fs');
const path = require('path');
const { pool, query, transaction } = require('../config/database');

function parseCsv(text) {
  const rows = [[]];
  let value = '', quoted = false;
  text = text.replace(/^﻿/, '');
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

async function main() {
  const items = parseCsv(fs.readFileSync(path.join(__dirname, 'my_products.csv'), 'utf8'));
  const shops = await query("SELECT id, name FROM shops WHERE approval_status = 'approved'");
  const cats = await query('SELECT id, name FROM categories WHERE is_active = 1');
  const find = (list, name) => list.find(x => x.name.toLowerCase() === String(name).toLowerCase());
  const errors = [], ready = [];

  items.forEach((p, i) => {
    const shop = find(shops, p.shop), cat = find(cats, p.category);
    const price = Number(p.price), sale = p.sale_price ? Number(p.sale_price) : null, stock = Number(p.stock);
    const bad = [];
    if (!p.name) bad.push('name missing');
    if (!p.sku) bad.push('sku missing');
    if (!shop) bad.push(`unknown shop "${p.shop}"`);
    if (!cat) bad.push(`unknown category "${p.category}"`);
    if (!(price > 0)) bad.push('bad price');
    if (sale !== null && !(sale > 0 && sale < price)) bad.push('sale_price must be below price');
    if (!p.stock || !Number.isInteger(stock) || stock < 0) bad.push('bad stock');
    if (!p.image_file || !fs.existsSync(path.join(__dirname, '../public/images/my-products', p.image_file))) bad.push(`image not found "${p.image_file}"`);
    if (/default/i.test(p.image_file)) bad.push('image name must not contain "default" (the shop hides it)');
    if (bad.length) return errors.push(`Row ${i + 2}: ${bad.join(', ')}`);
    const sku = p.sku.toUpperCase();
    const slug = `${p.name} ${sku}`.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    ready.push([shop.id, cat.id, p.name, slug, p.description, sku, price, sale, stock, `/images/my-products/${p.image_file}`]);
  });

  if (errors.length || !ready.length) {
    console.log('Nothing imported.\n' + errors.join('\n'));
    console.log('\nValid shops:', shops.map(s => s.name).join(' | '));
    console.log('Valid categories:', cats.map(c => c.name).join(' | '));
    process.exitCode = 1;
    return;
  }
  await transaction(async (c) => {
    for (const row of ready) {
      await c.execute(
        `INSERT INTO products (shop_id, category_id, name, slug, description, sku, price, sale_price, stock_qty, image_url, is_active)
         VALUES (?,?,?,?,?,?,?,?,?,?,1)
         ON DUPLICATE KEY UPDATE shop_id=VALUES(shop_id), category_id=VALUES(category_id), name=VALUES(name), slug=VALUES(slug),
         description=VALUES(description), price=VALUES(price), sale_price=VALUES(sale_price), stock_qty=VALUES(stock_qty),
         image_url=VALUES(image_url), is_active=1`, row);
    }
  });
  console.log(`Imported ${ready.length} products.`);
}
main().catch(e => { console.error('Failed:', e.message); process.exitCode = 1; }).finally(() => pool.end());
