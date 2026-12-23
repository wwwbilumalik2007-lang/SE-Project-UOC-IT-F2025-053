// Restores the 10 default categories and re-activates any that are disabled.
// Never deletes anything; existing categories (and their products) are untouched.
// Run: node database/restore_categories.js
const { pool, query } = require('../config/database');

const DEFAULTS = [
  [1, 'Chakwal Sweets & Rewri', 'chakwal-sweets-rewri', 'Authentic sweets, khasta rewri and traditional halwa from Chakwal heritage shops.', 5.00],
  [2, 'Mobiles & Accessories', 'mobiles-accessories', 'Smart devices, charging cables, adapters and audio gear.', 6.50],
  [3, 'Organic Farm & Grocery', 'organic-farm-grocery', 'Pure desi ghee, wild honey, farm fresh butter and pickles.', 4.00],
  [4, 'Apparel & Footwear', 'apparel-footwear', 'Traditional dress materials, khussa footwear and daily wear.', 8.00],
  [5, 'Home & Hardware', 'home-hardware', 'Tools, kitchenware and general household supplies.', 5.00],
  [6, 'Bike Parts & Auto Care', 'bike-parts-auto-care', 'Motorcycle spare parts, LED lights, engine oils, helmets and bike accessories.', 6.00],
  [7, 'Home Decor & Living', 'home-decor-living', 'Artisan wall clocks, aesthetic lamps, fairy lights, vases and home accents.', 7.00],
  [8, 'Kitchen & Daily Essentials', 'kitchen-daily-essentials', 'Cookware, non-stick pans, revolving spice racks, thermal flasks and household goods.', 5.50],
  [9, 'Beauty, Cosmetics & Makeup', 'beauty-cosmetics-makeup', 'Professional makeup kits, velvet lipsticks, organic face wash and skincare.', 8.50],
  [10, 'Baby Care & Maternity', 'baby-care-maternity', 'BPA-free baby feeder bottles, silicone pacifiers, organic wet wipes and baby bath care.', 5.00],
];

(async () => {
  try {
    const [{ total, active }] = await query('SELECT COUNT(*) AS total, COALESCE(SUM(is_active = 1), 0) AS active FROM categories');
    console.log(`Before: ${total} categories, ${active} active.`);
    for (const [id, name, slug, description, rate] of DEFAULTS) {
      await query(
        `INSERT INTO categories (id, name, slug, description, commission_rate, is_active)
         VALUES (?, ?, ?, ?, ?, 1)
         ON DUPLICATE KEY UPDATE is_active = 1`,
        [id, name, slug, description, rate]
      );
    }
    await query('UPDATE categories SET is_active = 1');
    const [after] = await query('SELECT COUNT(*) AS total, SUM(is_active = 1) AS active FROM categories');
    console.log(`After: ${after.total} categories, ${after.active} active. Reload the Add Product page.`);
  } catch (e) {
    console.error('Failed:', e.message);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
})();
