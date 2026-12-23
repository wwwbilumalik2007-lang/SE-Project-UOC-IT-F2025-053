// Adds 27 products with unique photos to an admin-owned official store.
// Run: node database/add_300_products.js   (safe to run again)
const fs = require('fs');
const path = require('path');
const { pool, query, transaction } = require('../config/database');

const SWEET = 'Chakwal Sweets & Rewri', MOB = 'Mobiles & Accessories', FARM = 'Organic Farm & Grocery',
  BIKE = 'Bike Parts & Auto Care', DECOR = 'Home Decor & Living', KIT = 'Kitchen & Daily Essentials',
  BEAUTY = 'Beauty, Cosmetics & Makeup', BABY = 'Baby Care & Maternity';
// image, name, category, unit price (PKR)
const base = [
  ['baby-feeder','Baby Feeding Bottle Set',BABY,950], ['baby-pacifier','Silicone Baby Pacifier',BABY,350], ['baby-wipes','Baby Wipes 72 Sheets',BABY,550],
  ['basmati-rice','Super Basmati Rice 1kg',FARM,450], ['desi-butter','Desi Butter (Makkhan)',FARM,900], ['olive-pickle','Olive Pickle Jar',FARM,600], ['wild-honey','Berry Honey 500g',FARM,1400],
  ['bike-chain','Motorcycle Chain and Sprocket Kit',BIKE,2400], ['bike-cover','Motorcycle Dust Cover',BIKE,850], ['bike-headlight','LED Motorcycle Headlight',BIKE,2200], ['bike-oil','4T Motorcycle Engine Oil 700ml',BIKE,950],
  ['ceramic-vase','Ceramic Flower Vase',DECOR,1500], ['fairy-lights','Curtain Fairy Lights with Remote',DECOR,1100], ['floor-rug','Traditional Pattern Floor Rug',DECOR,4500], ['wall-clock','3D DIY Wall Clock',DECOR,1300],
  ['frying-pan','Non-Stick Pan with Glass Lid 28cm',KIT,3200], ['spice-rack','Rotating Spice Rack with Jars',KIT,2600], ['thermal-flask','Thermal Flask 1.2L with Cup',KIT,3800],
  ['face-wash','Tea Tree Foaming Face Wash 150ml',BEAUTY,750], ['lipstick-set','Velvet Lipstick Set 6 Pieces',BEAUTY,1200], ['makeup-kit','Complete Makeup Collection',BEAUTY,4200],
  ['fast-charger','Fast Charger with Cable',MOB,1250], ['neckband','Wireless Neckband Earphones',MOB,1600], ['tempered-glass','9D Tempered Glass Protector',MOB,300],
  ['rewri','Chakwal Rewri Box',SWEET,500], ['sohan-halwa','Sohan Halwa Tin',SWEET,850], ['til-patti','Gur Til Patti 500g',SWEET,600]
];
const packs = [1];

const items = [];
for (const qty of packs) {
  for (const [img, name, cat, unit] of base) {
    if (items.length === 300) break;
    const off = qty === 1 ? 0 : Math.min(0.15, qty * 0.01); // bulk saving
    items.push({
      sku: 'SW-' + String(items.length + 1).padStart(4, '0'),
      name: qty === 1 ? name : `${name} - Pack of ${qty}`,
      cat, img: `/images/products/${img}.jpg`,
      price: Math.round(unit * qty * (1 - off) / 10) * 10,
      stock: Math.max(5, Math.round(120 / qty)),
      desc: `${name}. This listing contains ${qty} unit${qty > 1 ? 's' : ''}. Cash on Delivery available.`
    });
  }
}

async function main() {
  const missing = base.filter(b => !fs.existsSync(path.join(__dirname, '../public/images/products', b[0] + '.jpg')));
  if (missing.length) throw new Error('Missing images: ' + missing.map(b => b[0]).join(', '));
  const cats = await query('SELECT id, name FROM categories');
  const catId = Object.fromEntries(cats.map(c => [c.name, c.id]));
  const noCat = [...new Set(items.map(i => i.cat).filter(c => !catId[c]))];
  if (noCat.length) throw new Error('Missing categories: ' + noCat.join(' | '));
  const [admin] = await query("SELECT id FROM users WHERE role = 'admin' ORDER BY id LIMIT 1");
  if (!admin) throw new Error('No admin user found.');

  await transaction(async (c) => {
    // hide earlier pack-size listings
    await c.query("UPDATE products SET is_active = 0 WHERE sku LIKE 'SW-%'");
    let [[shop]] = await c.query('SELECT id FROM shops WHERE seller_id = ?', [admin.id]);
    if (!shop) {
      const [r] = await c.query(
        "INSERT INTO shops (seller_id, name, slug, description, address, phone, approval_status) VALUES (?, 'Shopping Wopping Official', 'shopping-wopping-official', 'Official store managed by admin', 'Chakwal, Pakistan', '03000000000', 'approved')",
        [admin.id]);
      shop = { id: r.insertId };
    }
    for (const p of items) {
      await c.execute(
        `INSERT INTO products (shop_id, category_id, name, slug, description, sku, price, stock_qty, image_url, is_active)
         VALUES (?,?,?,?,?,?,?,?,?,1)
         ON DUPLICATE KEY UPDATE name=VALUES(name), price=VALUES(price), image_url=VALUES(image_url), is_active=1`,
        [shop.id, catId[p.cat], p.name, p.sku.toLowerCase(), p.desc, p.sku, p.price, p.stock, p.img]);
    }
    await c.query('UPDATE categories SET is_active = 1 WHERE id IN (?)', [[...new Set(items.map(i => catId[i.cat]))]]);
  });
  console.log(`Added ${items.length} products to the official store.`);
}
main().catch(e => { console.error('Failed:', e.message); process.exitCode = 1; }).finally(() => pool.end());
