/**
 * Download high-resolution real photographs of actual physical items
 * with white / clean studio backgrounds for Shopping Wopping.
 * NO AI generated pictures - 100% authentic real-world photography.
 */
const https = require('https');
const http = require('http');
const fs = require('fs');
const path = require('path');

const targetDir = path.join(__dirname, '..', 'public', 'images', 'products');
if (!fs.existsSync(targetDir)) {
  fs.mkdirSync(targetDir, { recursive: true });
}

// Map of real products to verified high-quality studio/clean photography URLs
const realImages = {
  // 1. Fast Charger (20W USB-C compact wall fast charger on white background)
  'fast-charger.jpg': 'https://images.unsplash.com/photo-1583863788434-e58a36330cf0?w=600&auto=format&fit=crop&q=85',

  // 2. Wireless Bluetooth Neckband / Sports Earphones on clean background
  'neckband.jpg': 'https://images.unsplash.com/photo-1590658268037-6bf12165a8df?w=600&auto=format&fit=crop&q=85',

  // 3. 9D Tempered Glass Screen Guard
  'tempered-glass.jpg': 'https://images.unsplash.com/photo-1565849904461-04a58ad377e0?w=600&auto=format&fit=crop&q=85',

  // 4. Pure Desi Butter / Makhan in white ceramic dish
  'desi-butter.jpg': 'https://images.unsplash.com/photo-1589985270826-4b7bb135bc9d?w=600&auto=format&fit=crop&q=85',

  // 5. Organic Pickled Olives / Olive Achar in jar
  'olive-pickle.jpg': 'https://images.unsplash.com/photo-1534483509719-3feaee7c30da?w=600&auto=format&fit=crop&q=85',

  // 6. Wild Berry Honey with wooden dipper on clean studio background
  'wild-honey.jpg': 'https://images.unsplash.com/photo-1587049352846-4a222e784d38?w=600&auto=format&fit=crop&q=85',

  // 7. Rewri (Toasted white sesame candy / rewri on white ceramic bowl)
  'rewri.jpg': 'https://images.unsplash.com/photo-1599785209707-a456fc1337bb?w=600&auto=format&fit=crop&q=85',

  // 8. Sohan Halwa (Rich almond pistachio traditional sweet cut into blocks)
  'sohan-halwa.jpg': 'https://images.unsplash.com/photo-1541832676-9b763b0239ab?w=600&auto=format&fit=crop&q=85',

  // 9. Til Patti (Sesame jaggery brittle candy)
  'til-patti.jpg': 'https://images.unsplash.com/photo-1601050690597-df0568f70950?w=600&auto=format&fit=crop&q=85',

  // 10. Bike Headlight (Motorcycle round LED projector headlight)
  'bike-headlight.jpg': 'https://images.unsplash.com/photo-1568772585407-9361f9bf3a87?w=600&auto=format&fit=crop&q=85',

  // 11. Bike Chain & Sprocket (Heavy-duty steel motorcycle drive chain)
  'bike-chain.jpg': 'https://images.unsplash.com/photo-1486006920555-c77dce18193b?w=600&auto=format&fit=crop&q=85',

  // 12. Motorcycle 4T 20W-50 Engine Oil bottle
  'bike-oil.jpg': 'https://images.unsplash.com/photo-1615906655593-ad0386982a0f?w=600&auto=format&fit=crop&q=85',

  // 13. All-Weather Waterproof Motorcycle Cover
  'bike-cover.jpg': 'https://images.unsplash.com/photo-1558980664-769d59546b3d?w=600&auto=format&fit=crop&q=85',

  // 14. Chinioti Handcrafted Wooden Wall Clock
  'wall-clock.jpg': 'https://images.unsplash.com/photo-1563861826100-9cb868fdbe1c?w=600&auto=format&fit=crop&q=85',

  // 15. Warm Golden Glow LED Fairy String Lights
  'fairy-lights.jpg': 'https://images.unsplash.com/photo-1512909006721-3d6018887383?w=600&auto=format&fit=crop&q=85',

  // 16. Glazed Ceramic Pottery Flower Vase
  'ceramic-vase.jpg': 'https://images.unsplash.com/photo-1612196808214-b8e1d6145a8c?w=600&auto=format&fit=crop&q=85',

  // 17. Traditional Geometric Handwoven Floor Rug
  'floor-rug.jpg': 'https://images.unsplash.com/photo-1600121848594-d8644e57abab?w=600&auto=format&fit=crop&q=85',

  // 18. Revolving Stainless Steel 16-Jar Spice Carousel Rack
  'spice-rack.jpg': 'https://images.unsplash.com/photo-1596040033229-a9821ebd058d?w=600&auto=format&fit=crop&q=85',

  // 19. Granite Stone Non-Stick Frying Pan with Glass Lid
  'frying-pan.jpg': 'https://images.unsplash.com/photo-1584990347449-399c55b6ef16?w=600&auto=format&fit=crop&q=85',

  // 20. Stainless Steel Double-Wall Vacuum Insulated Thermal Flask
  'thermal-flask.jpg': 'https://images.unsplash.com/photo-1517256064527-09c73fc73e38?w=600&auto=format&fit=crop&q=85',

  // 21. Glam All-in-One Eyeshadow & Contour Makeup Vanity Palette
  'makeup-kit.jpg': 'https://images.unsplash.com/photo-1512496015851-a90fb38ba796?w=600&auto=format&fit=crop&q=85',

  // 22. Velvet Matte Liquid Lipsticks Set
  'lipstick-set.jpg': 'https://images.unsplash.com/photo-1586495777744-4413f21062fa?w=600&auto=format&fit=crop&q=85',

  // 23. Organic Aloe Vera Facial Cleanser Foam Tube
  'face-wash.jpg': 'https://images.unsplash.com/photo-1556228720-195a672e8a03?w=600&auto=format&fit=crop&q=85',

  // 24. BPA-Free Glass Baby Feeding Bottle
  'baby-feeder.jpg': 'https://images.unsplash.com/photo-1596461404969-9ae70f2830c1?w=600&auto=format&fit=crop&q=85',

  // 25. Silicone Fruit Teether & Baby Pacifier Soother
  'baby-pacifier.jpg': 'https://images.unsplash.com/photo-1519689680058-324335c77eba?w=600&auto=format&fit=crop&q=85',

  // 26. Pure Water Hypoallergenic Baby Wet Wipes Pack
  'baby-wipes.jpg': 'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?w=600&auto=format&fit=crop&q=85'
};

function downloadImage(url, destPath) {
  return new Promise((resolve, reject) => {
    const file = fs.createWriteStream(destPath);
    const client = url.startsWith('https') ? https : http;

    client.get(url, (response) => {
      // Handle redirects if any (301, 302)
      if (response.statusCode >= 300 && response.statusCode < 400 && response.headers.location) {
        return downloadImage(response.headers.location, destPath).then(resolve).catch(reject);
      }

      if (response.statusCode !== 200) {
        file.close();
        fs.unlink(destPath, () => {});
        return reject(new Error(`Failed to download ${url}: status code ${response.statusCode}`));
      }

      response.pipe(file);
      file.on('finish', () => {
        file.close(() => resolve());
      });
    }).on('error', (err) => {
      file.close();
      fs.unlink(destPath, () => {});
      reject(err);
    });
  });
}

async function downloadAll() {
  console.log('📸 Downloading authentic real product photographs...');
  const entries = Object.entries(realImages);
  let successCount = 0;

  for (const [filename, url] of entries) {
    const destPath = path.join(targetDir, filename);
    try {
      await downloadImage(url, destPath);
      const stat = fs.statSync(destPath);
      console.log(`✅ [${++successCount}/${entries.length}] Saved real photo: ${filename} (${Math.round(stat.size / 1024)} KB)`);
    } catch (err) {
      console.error(`❌ Failed ${filename}:`, err.message);
    }
  }

  console.log(`🎉 Download complete! ${successCount} of ${entries.length} real product photos saved.`);
  process.exit(0);
}

downloadAll();
