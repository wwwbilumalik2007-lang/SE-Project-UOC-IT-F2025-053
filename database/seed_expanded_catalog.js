/**
 * Seed Expanded Catalog for ChakBazaar
 * Adds categories, sellers, approved shops, and products for:
 * - Bike parts & auto care
 * - Home decor & living
 * - Kitchen & daily essentials
 * - Beauty, cosmetics & makeup
 * - Baby care & maternity
 */

const { query } = require('../config/database');
const bcrypt = require('bcryptjs');

async function seedExpandedCatalog() {
  console.log('🚀 Seeding Expanded Catalog for ChakBazaar...');

  const passwordHash = await bcrypt.hash('Password123!', 10);

  // 1. Categories
  const categories = [
    { id: 6, name: 'Bike Parts & Auto Care', slug: 'bike-parts-auto-care', description: 'Motorcycle spare parts, LED lights, engine oils, helmets and bike accessories.', commission_rate: 6.00 },
    { id: 7, name: 'Home Decor & Living', slug: 'home-decor-living', description: 'Artisan wall clocks, aesthetic lamps, fairy lights, vases and home accents.', commission_rate: 7.00 },
    { id: 8, name: 'Kitchen & Daily Essentials', slug: 'kitchen-daily-essentials', description: 'Cookware, non-stick pans, revolving spice racks, thermal flasks and household goods.', commission_rate: 5.50 },
    { id: 9, name: 'Beauty, Cosmetics & Makeup', slug: 'beauty-cosmetics-makeup', description: 'Professional makeup kits, velvet lipsticks, organic face wash and skincare.', commission_rate: 8.50 },
    { id: 10, name: 'Baby Care & Maternity', slug: 'baby-care-maternity', description: 'BPA-free baby feeder bottles, silicone pacifiers, organic wet wipes and baby bath care.', commission_rate: 5.00 }
  ];

  for (const cat of categories) {
    await query(
      `INSERT INTO categories (id, name, slug, description, commission_rate)
       VALUES (?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE name=VALUES(name), description=VALUES(description), commission_rate=VALUES(commission_rate)`,
      [cat.id, cat.name, cat.slug, cat.description, cat.commission_rate]
    );
  }
  console.log('✅ Categories seeded.');

  // 2. Sellers
  const sellers = [
    { id: 10, name: 'Bilal Asghar (Chakwal Auto Spares)', email: 'bilal.bike@cartaura.pk', phone: '03051112233', role: 'seller', status: 'active', language: 'en' },
    { id: 11, name: 'Mian Naveed (Gulberg Home Decor)', email: 'naveed.decor@cartaura.pk', phone: '03062223344', role: 'seller', status: 'active', language: 'en' },
    { id: 12, name: 'Dr. Faiza Razi (Al-Razi Glam)', email: 'faiza.glam@cartaura.pk', phone: '03073334455', role: 'seller', status: 'active', language: 'en' },
    { id: 13, name: 'Saima Yasmin (Little Angels Baby)', email: 'saima.baby@cartaura.pk', phone: '03084445566', role: 'seller', status: 'active', language: 'en' }
  ];

  for (const s of sellers) {
    await query(
      `INSERT INTO users (id, name, email, phone, password_hash, role, status, language)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE name=VALUES(name), phone=VALUES(phone), role=VALUES(role), status=VALUES(status)`,
      [s.id, s.name, s.email, s.phone, passwordHash, s.role, s.status, s.language]
    );
  }
  console.log('✅ Sellers seeded.');

  // 3. Shops (All Approved)
  const shops = [
    {
      id: 5,
      seller_id: 10,
      name: 'Chakwal Auto Spares & Bike Zone',
      slug: 'chakwal-auto-spares',
      description: 'Genuine motorcycle parts, LED headlights, lubricants, and riding accessories on Talagang Road.',
      address: 'Shop #4, Auto Market, Main Talagang Road, Chakwal',
      phone: '03051112233',
      approval_status: 'approved',
      avg_rating: 4.90,
      total_reviews: 14
    },
    {
      id: 6,
      seller_id: 11,
      name: 'Gulberg Home Decor & Essentials',
      slug: 'gulberg-home-decor',
      description: 'Modern room decor, luxury wall clocks, fairy lighting, cookware, and kitchen organizers.',
      address: 'Shop #18, Bhaun Chowk Shopping Complex, Chakwal',
      phone: '03062223344',
      approval_status: 'approved',
      avg_rating: 4.85,
      total_reviews: 19
    },
    {
      id: 7,
      seller_id: 12,
      name: 'Al-Razi Cosmetics & Beauty Glam',
      slug: 'al-razi-cosmetics',
      description: '100% original cosmetics, beauty palettes, velvet lipsticks, organic face washes, and serums.',
      address: 'Shop #22, Ladies Market Section, Chappar Bazaar, Chakwal',
      phone: '03073334455',
      approval_status: 'approved',
      avg_rating: 5.00,
      total_reviews: 26
    },
    {
      id: 8,
      seller_id: 13,
      name: 'Little Angels Baby & Mother Care',
      slug: 'little-angels-baby-care',
      description: 'Certified BPA-free baby feeder bottles, gentle wipes, silicone teethers, and infant essentials.',
      address: 'DHQ Hospital Road, Near City Care Clinic, Chakwal',
      phone: '03084445566',
      approval_status: 'approved',
      avg_rating: 4.95,
      total_reviews: 21
    }
  ];

  for (const sh of shops) {
    await query(
      `INSERT INTO shops (id, seller_id, name, slug, description, address, phone, approval_status, avg_rating, total_reviews)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE name=VALUES(name), description=VALUES(description), address=VALUES(address), phone=VALUES(phone), approval_status=VALUES(approval_status), avg_rating=VALUES(avg_rating), total_reviews=VALUES(total_reviews)`,
      [sh.id, sh.seller_id, sh.name, sh.slug, sh.description, sh.address, sh.phone, sh.approval_status, sh.avg_rating, sh.total_reviews]
    );
  }
  console.log('✅ Shops seeded.');

  // 4. Products
  const products = [
    // Bike Parts (Shop 5, Cat 6)
    {
      id: 40,
      shop_id: 5,
      category_id: 6,
      name: 'Honda CG125 High-Power LED Projector Headlight',
      slug: 'honda-cg125-led-projector-headlight',
      description: 'Ultra-bright 6500K cool white LED projector headlight bulb for Honda CG125, CD70 and GS150. Heavy aluminium heatsink, anti-glare lens, and low battery consumption.',
      sku: 'AUT-101',
      price: 1650.00,
      sale_price: 1450.00,
      stock_qty: 35,
      low_stock_threshold: 5,
      image_url: '/images/products/bike-headlight.jpg',
      is_active: 1
    },
    {
      id: 41,
      shop_id: 5,
      category_id: 6,
      name: 'Heavy-Duty Chain Sprocket Kit (428H Heavy Link)',
      slug: 'heavy-duty-chain-sprocket-kit',
      description: 'Premium heat-treated carbon steel chain and sprocket kit for 125cc motorcycles. Extended durability, smooth torque transfer, and pre-lubricated high tensile links.',
      sku: 'AUT-102',
      price: 2400.00,
      sale_price: 2150.00,
      stock_qty: 25,
      low_stock_threshold: 4,
      image_url: '/images/products/bike-chain.jpg',
      is_active: 1
    },
    {
      id: 42,
      shop_id: 5,
      category_id: 6,
      name: 'Havoline 4T 20W-50 Premium Motorcycle Engine Oil (1L)',
      slug: 'havoline-4t-20w50-motorcycle-oil-1l',
      description: 'Authentic mineral 4-stroke motorcycle engine oil engineered for extreme Pakistani heat conditions. Exceptional clutch grip and thermal degradation resistance.',
      sku: 'AUT-103',
      price: 1150.00,
      sale_price: 1050.00,
      stock_qty: 40,
      low_stock_threshold: 8,
      image_url: '/images/products/bike-oil.jpg',
      is_active: 1
    },
    {
      id: 43,
      shop_id: 5,
      category_id: 6,
      name: 'All-Weather Waterproof & Dustproof Bike Cover',
      slug: 'all-weather-waterproof-bike-cover',
      description: 'Silver-coated UV-resistant polyester motorcycle cover with windproof buckle straps and elastic hem. Protects against rain, scorching sun, and Chakwal dust.',
      sku: 'AUT-104',
      price: 850.00,
      sale_price: 750.00,
      stock_qty: 50,
      low_stock_threshold: 10,
      image_url: '/images/products/bike-cover.jpg',
      is_active: 1
    },

    // Home Decor (Shop 6, Cat 7)
    {
      id: 44,
      shop_id: 6,
      category_id: 7,
      name: 'Chinioti Royal Carved 3D Wall Clock (24-inch Wooden)',
      slug: 'chinioti-royal-carved-3d-wall-clock',
      description: 'Exquisite hand-carved solid wood silent sweep wall clock. Elegant antique gold Roman numerals, battery operated, perfect focal piece for living rooms.',
      sku: 'DEC-201',
      price: 3200.00,
      sale_price: 2750.00,
      stock_qty: 15,
      low_stock_threshold: 3,
      image_url: '/images/products/wall-clock.jpg',
      is_active: 1
    },
    {
      id: 45,
      shop_id: 6,
      category_id: 7,
      name: 'Warm Golden Glow LED Fairy String Curtain Lights (10m)',
      slug: 'warm-golden-led-fairy-lights-10m',
      description: '100 LED warm white copper wire fairy lights with USB plug and 8 flashing modes. Waterproof flexible wire ideal for bedroom, backdrop, and festive room decor.',
      sku: 'DEC-202',
      price: 680.00,
      sale_price: 550.00,
      stock_qty: 60,
      low_stock_threshold: 10,
      image_url: '/images/products/fairy-lights.jpg',
      is_active: 1
    },
    {
      id: 46,
      shop_id: 6,
      category_id: 7,
      name: 'Potohar Handcrafted Glazed Ceramic Flower Vase',
      slug: 'potohar-handcrafted-glazed-ceramic-vase',
      description: 'Traditional handcrafted clay ceramic vase glazed in sage olive and terracotta tones. Designed for dried pampas grass, fresh flowers, and mantle decoration.',
      sku: 'DEC-203',
      price: 1450.00,
      sale_price: 1250.00,
      stock_qty: 20,
      low_stock_threshold: 4,
      image_url: '/images/products/ceramic-vase.jpg',
      is_active: 1
    },
    {
      id: 47,
      shop_id: 6,
      category_id: 7,
      name: 'Traditional Ethnic Geometric Soft Floor Rug (4x6 ft)',
      slug: 'traditional-ethnic-geometric-floor-rug',
      description: 'High-density plush woven living room area rug with non-slip backing. Beautiful ethnic diamond motifs that match modern and classic home interiors.',
      sku: 'DEC-204',
      price: 4500.00,
      sale_price: 3890.00,
      stock_qty: 12,
      low_stock_threshold: 3,
      image_url: '/images/products/floor-rug.jpg',
      is_active: 1
    },

    // Kitchen & Daily Essentials (Shop 6, Cat 8)
    {
      id: 48,
      shop_id: 6,
      category_id: 8,
      name: '360 Revolving Stainless Steel 16-Jar Spice Rack Carousel',
      slug: '360-revolving-spice-rack-16-jar',
      description: 'Rotating countertop spice organizer tower with 16 food-grade glass jars and sprinkler caps. Compact, space-saving design with smooth ball-bearing rotation.',
      sku: 'KIT-301',
      price: 2600.00,
      sale_price: 2200.00,
      stock_qty: 22,
      low_stock_threshold: 5,
      image_url: '/images/products/spice-rack.jpg',
      is_active: 1
    },
    {
      id: 49,
      shop_id: 6,
      category_id: 8,
      name: 'Granite Stone Non-Stick Deep Frying Pan with Glass Lid (28cm)',
      slug: 'granite-non-stick-deep-frying-pan-28cm',
      description: '5-layer scratch-resistant granite non-stick coating requiring 80% less cooking oil. Induction and gas stove compatible with stay-cool wooden finish handle.',
      sku: 'KIT-302',
      price: 2950.00,
      sale_price: 2550.00,
      stock_qty: 18,
      low_stock_threshold: 4,
      image_url: '/images/products/frying-pan.jpg',
      is_active: 1
    },
    {
      id: 50,
      shop_id: 6,
      category_id: 8,
      name: 'Double-Wall Stainless Steel Vacuum Thermal Flask (1.2L)',
      slug: 'double-wall-vacuum-thermal-flask-12l',
      description: 'Surgical-grade 304 stainless steel thermos keeps chai hot for 18 hours or cold drinks chilled for 24 hours. Leakproof push-button spout with insulated serving cup.',
      sku: 'KIT-303',
      price: 1850.00,
      sale_price: 1550.00,
      stock_qty: 30,
      low_stock_threshold: 6,
      image_url: '/images/products/thermal-flask.jpg',
      is_active: 1
    },

    // Cosmetics & Makeup (Shop 7, Cat 9)
    {
      id: 51,
      shop_id: 7,
      category_id: 9,
      name: 'All-in-One Glam Professional Eyeshadow & Contour Makeup Kit',
      slug: 'all-in-one-glam-makeup-kit-palette',
      description: 'Comprehensive 54-shade cosmetic vanity palette featuring highly pigmented matte & shimmer eyeshadows, contour, blush, and highlighter with built-in HD mirror.',
      sku: 'COS-401',
      price: 3400.00,
      sale_price: 2890.00,
      stock_qty: 28,
      low_stock_threshold: 5,
      image_url: '/images/products/makeup-kit.jpg',
      is_active: 1
    },
    {
      id: 52,
      shop_id: 7,
      category_id: 9,
      name: 'Velvet Matte Long-Lasting Liquid Lipstick 6-Shade Set',
      slug: 'velvet-matte-liquid-lipstick-6-shade-set',
      description: 'Waterproof, smudge-proof liquid lipsticks infused with Vitamin E and Jojoba oil. Includes iconic nude, peach, rose, and berry shades that stay flawless for 16 hours.',
      sku: 'COS-402',
      price: 1650.00,
      sale_price: 1390.00,
      stock_qty: 45,
      low_stock_threshold: 8,
      image_url: '/images/products/lipstick-set.jpg',
      is_active: 1
    },
    {
      id: 53,
      shop_id: 7,
      category_id: 9,
      name: 'Organic Aloe Vera & Tea Tree Clarifying Herbal Face Wash (150ml)',
      slug: 'organic-aloe-tea-tree-face-wash-150ml',
      description: 'Gentle sulfate-free daily foam cleanser crafted with natural organic aloe vera extract and Australian tea tree oil to fight acne, excess sebum, and pollution.',
      sku: 'COS-403',
      price: 750.00,
      sale_price: 620.00,
      stock_qty: 55,
      low_stock_threshold: 10,
      image_url: '/images/products/face-wash.jpg',
      is_active: 1
    },

    // Baby Care & Maternity (Shop 8, Cat 10)
    {
      id: 54,
      shop_id: 8,
      category_id: 10,
      name: 'BPA-Free Anti-Colic Wide-Neck Glass Baby Feeding Bottle (240ml)',
      slug: 'bpa-free-anti-colic-glass-baby-feeder-240ml',
      description: 'Medical-grade borosilicate glass baby feeder with spiral silicone orthodontic nipple and triple-vent anti-colic air valve to prevent gas and burping.',
      sku: 'BAB-501',
      price: 1250.00,
      sale_price: 990.00,
      stock_qty: 35,
      low_stock_threshold: 6,
      image_url: '/images/products/baby-feeder.jpg',
      is_active: 1
    },
    {
      id: 55,
      shop_id: 8,
      category_id: 10,
      name: 'Soft Food-Grade Silicone Fruit Teether & Pacifier Set',
      slug: 'silicone-fruit-teether-pacifier-set',
      description: '100% chewable BPA-free silicone feeder pacifier with protective hygiene cap. Safely introduces fresh fruits and puree to soothing teething gums.',
      sku: 'BAB-502',
      price: 650.00,
      sale_price: 490.00,
      stock_qty: 50,
      low_stock_threshold: 8,
      image_url: '/images/products/baby-pacifier.jpg',
      is_active: 1
    },
    {
      id: 56,
      shop_id: 8,
      category_id: 10,
      name: 'Pure Water Hypoallergenic Organic Baby Wet Wipes (Pack of 3 x 80s)',
      slug: 'pure-water-hypoallergenic-baby-wet-wipes-3pk',
      description: '99.9% EDI purified water wipes with organic chamomile and aloe vera. Alcohol-free, paraben-free, extra thick pearl-embossed fabric safe for newborn face and skin.',
      sku: 'BAB-503',
      price: 950.00,
      sale_price: 780.00,
      stock_qty: 40,
      low_stock_threshold: 8,
      image_url: '/images/products/baby-wipes.jpg',
      is_active: 1
    }
  ];

  for (const p of products) {
    await query(
      `INSERT INTO products (id, shop_id, category_id, name, slug, description, sku, price, sale_price, stock_qty, low_stock_threshold, image_url, is_active)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE name=VALUES(name), description=VALUES(description), price=VALUES(price), sale_price=VALUES(sale_price), stock_qty=VALUES(stock_qty), low_stock_threshold=VALUES(low_stock_threshold), image_url=VALUES(image_url), is_active=VALUES(is_active)`,
      [p.id, p.shop_id, p.category_id, p.name, p.slug, p.description, p.sku, p.price, p.sale_price, p.stock_qty, p.low_stock_threshold, p.image_url, p.is_active]
    );
  }
  console.log(`✅ ${products.length} Products seeded.`);

  console.log('🎉 Expanded Catalog Seeding Completed Successfully!');
  process.exit(0);
}

seedExpandedCatalog().catch(err => {
  console.error('❌ Error seeding expanded catalog:', err);
  process.exit(1);
});
