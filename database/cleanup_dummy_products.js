const { query } = require('../config/database');

async function cleanDummyProducts() {
  console.log('🧹 Cleaning up dummy and test items...');

  // Find all tables that reference orders
  const refs = await query(`
    SELECT TABLE_NAME, COLUMN_NAME
    FROM INFORMATION_SCHEMA.KEY_COLUMN_USAGE
    WHERE REFERENCED_TABLE_NAME = 'orders' AND TABLE_SCHEMA = 'uoc_marketplace'
  `);
  console.log('Order referencing tables:', refs);

  // Find all test orders (id > 3)
  const testOrders = await query('SELECT id FROM orders WHERE id > 3');
  const testOrderIds = testOrders.map(o => o.id);

  if (testOrderIds.length > 0) {
    // Delete from all referencing tables first
    for (const ref of refs) {
      await query(`DELETE FROM ${ref.TABLE_NAME} WHERE ${ref.COLUMN_NAME} IN (?)`, [testOrderIds]);
      console.log(`Cleaned from ${ref.TABLE_NAME}`);
    }
    // Delete from orders
    await query('DELETE FROM orders WHERE id IN (?)', [testOrderIds]);
    console.log(`Deleted ${testOrderIds.length} test orders.`);
  }

  // Now delete products where id not in (26 genuine products)
  const validIds = [1, 2, 3, 4, 5, 6, 7, 8, 9, 40, 41, 42, 43, 44, 45, 46, 47, 48, 49, 50, 51, 52, 53, 54, 55, 56];
  const delRes = await query('DELETE FROM products WHERE id NOT IN (?)', [validIds]);
  console.log(`Deleted ${delRes.affectedRows} dummy/test products.`);

  const remaining = await query('SELECT id, name, sku, image_url FROM products ORDER BY id ASC');
  console.log(`✅ Total active products remaining: ${remaining.length}`);
  remaining.forEach(r => console.log(`[#${r.id}] ${r.name} -> ${r.image_url}`));

  process.exit(0);
}

cleanDummyProducts().catch(err => {
  console.error('❌ Error during cleanup:', err);
  process.exit(1);
});
