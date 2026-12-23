// Removes all current products. Users, shops, categories and orders are kept.
// Preview: node database/remove_old_products.js
// Apply:   node database/remove_old_products.js --yes
const fs = require('fs');
const path = require('path');
const { pool, query, transaction } = require('../config/database');

async function main() {
  const [{ total }] = await query('SELECT COUNT(*) AS total FROM products');
  const [{ ordered }] = await query('SELECT COUNT(DISTINCT product_id) AS ordered FROM order_items WHERE product_id IS NOT NULL');
  console.log(`Products: ${total}. In past orders (will be hidden): ${ordered}. Others will be deleted.`);
  if (!process.argv.includes('--yes')) return console.log('Preview only. Add --yes to apply.');

  // Full backup of every table first
  const dump = {};
  for (const row of await query('SHOW TABLES')) {
    const table = Object.values(row)[0];
    dump[table] = await query(`SELECT * FROM \`${table}\``);
  }
  const dir = path.join(__dirname, 'backups');
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `before-cleanup-${Date.now()}.json`);
  fs.writeFileSync(file, JSON.stringify(dump));
  console.log('Backup saved:', file);

  await transaction(async (c) => {
    // Products in orders cannot be deleted without damaging order history
    await c.query('UPDATE products SET is_active = 0 WHERE id IN (SELECT product_id FROM order_items WHERE product_id IS NOT NULL)');
    const [r] = await c.query('DELETE FROM products WHERE id NOT IN (SELECT product_id FROM order_items WHERE product_id IS NOT NULL)');
    console.log(`Deleted ${r.affectedRows} products.`);
  });
}
main().catch(e => { console.error('Failed:', e.message); process.exitCode = 1; }).finally(() => pool.end());
