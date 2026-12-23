/**
 * Update all product image URLs in database to genuine JPG photography
 */
const { query } = require('../config/database');

const updates = [
  { id: 1, img: '/images/products/rewri.jpg' },
  { id: 2, img: '/images/products/sohan-halwa.jpg' },
  { id: 3, img: '/images/products/til-patti.jpg' },
  { id: 4, img: '/images/products/fast-charger.jpg' },
  { id: 5, img: '/images/products/neckband.jpg' },
  { id: 6, img: '/images/products/tempered-glass.jpg' },
  { id: 7, img: '/images/products/desi-butter.jpg' },
  { id: 8, img: '/images/products/olive-pickle.jpg' },
  { id: 9, img: '/images/products/wild-honey.jpg' },

  { id: 40, img: '/images/products/bike-headlight.jpg' },
  { id: 41, img: '/images/products/bike-chain.jpg' },
  { id: 42, img: '/images/products/bike-oil.jpg' },
  { id: 43, img: '/images/products/bike-cover.jpg' },
  { id: 44, img: '/images/products/wall-clock.jpg' },
  { id: 45, img: '/images/products/fairy-lights.jpg' },
  { id: 46, img: '/images/products/ceramic-vase.jpg' },
  { id: 47, img: '/images/products/floor-rug.jpg' },
  { id: 48, img: '/images/products/spice-rack.jpg' },
  { id: 49, img: '/images/products/frying-pan.jpg' },
  { id: 50, img: '/images/products/thermal-flask.jpg' },
  { id: 51, img: '/images/products/makeup-kit.jpg' },
  { id: 52, img: '/images/products/lipstick-set.jpg' },
  { id: 53, img: '/images/products/face-wash.jpg' },
  { id: 54, img: '/images/products/baby-feeder.jpg' },
  { id: 55, img: '/images/products/baby-pacifier.jpg' },
  { id: 56, img: '/images/products/baby-wipes.jpg' }
];

async function updateImages() {
  console.log('🔄 Updating database product image URLs to real photography (.jpg)...');
  for (const item of updates) {
    await query('UPDATE products SET image_url = ? WHERE id = ?', [item.img, item.id]);
    console.log(`Updated Product #${item.id} -> ${item.img}`);
  }
  console.log('✅ All 26 products updated successfully in database!');
  process.exit(0);
}

updateImages().catch(err => {
  console.error('❌ Error updating image URLs:', err);
  process.exit(1);
});
