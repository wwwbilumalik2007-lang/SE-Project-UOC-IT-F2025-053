/**
 * Adds the 1,000-product catalog expansion to an EXISTING database
 * without touching users, orders, carts or anything else.
 *
 *   npm run db:seed:products
 *
 * It is safe to run more than once (fixed ids + ON DUPLICATE KEY UPDATE).
 * NOTE: seed_1000_products.sql is now intentionally empty, so this adds nothing.
 * `npm run db:migrate` also loads no products.
 */
require('dotenv').config();
const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');

async function run() {
  const sqlPath = path.join(__dirname, 'seed_1000_products.sql');
  // The file starts with "USE uoc_marketplace;" - drop it and use DB_NAME from .env instead.
  const sql = fs.readFileSync(sqlPath, 'utf8').replace(/^USE\s+[^;]+;\s*$/m, '');

  const conn = await mysql.createConnection({
    host: process.env.DB_HOST || '127.0.0.1',
    port: parseInt(process.env.DB_PORT || '3307', 10),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'uoc_marketplace',
    multipleStatements: true
  });

  try {
    await conn.query(sql);
    const [[{ total }]] = await conn.query('SELECT COUNT(*) AS total FROM products WHERE id BETWEEN 1001 AND 2000');
    console.log(`Done. ${total} catalog-expansion products are in the database.`);
    const [rows] = await conn.query(
      `SELECT c.name AS category, COUNT(*) AS products
         FROM products p JOIN categories c ON c.id = p.category_id
        WHERE p.id BETWEEN 1001 AND 2000
        GROUP BY c.id, c.name ORDER BY c.id`);
    rows.forEach(r => console.log(`  ${String(r.products).padStart(3)}  ${r.category}`));
  } finally {
    await conn.end();
  }
}

run().catch(err => { console.error('Seeding failed:', err.message); process.exit(1); });
