/**
 * Generates 1,000 catalog products (100 per category x 10 categories) as plain SQL.
 *
 *   node database/generate_1000_products.js
 *
 * Output:
 *   - database/seed_1000_products.sql   (idempotent; safe to run on an existing database)
 *   - database/seed.sql                 (the same block is appended between marker comments,
 *                                        so a fresh `npm run db:migrate` also loads it)
 *
 * Every row uses exactly the same columns as the existing sample products in seed.sql:
 *   id, shop_id, category_id, name, slug, description, sku, price, sale_price,
 *   stock_qty, low_stock_threshold, image_url, is_active
 *
 * Image paths follow the existing convention  /images/products/<name>.<ext>
 * (no path contains the word "default", because the catalog query hides those).
 * The generator is deterministic: running it twice gives byte-identical output.
 */

const fs = require('fs');
const path = require('path');

// ---------- deterministic PRNG so output never changes between runs ----------
function mulberry32(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = mulberry32(20261129);

// ---------- reusable variant sets: [label, price multiplier] ----------
const SETS = {
  wt:   [['250g Box', .3], ['500g Box', .55], ['1 kg Tin', 1], ['2 kg Gift Tin', 1.95], ['5 kg Wedding Pack', 4.7]],
  gr:   [['250g Pack', .3], ['500g Pack', .55], ['1 kg Pack', 1], ['2 kg Pack', 1.9], ['5 kg Bag', 4.6]],
  ml:   [['250ml', .3], ['500ml', .55], ['1 Litre', 1], ['2 Litre', 1.9], ['5 Litre', 4.6]],
  bml:  [['50ml', .4], ['100ml', .65], ['150ml', 1], ['250ml', 1.5], ['500ml', 2.6]],
  col:  [['Black', 1], ['White', 1], ['Navy Blue', 1.03], ['Olive Green', 1.03], ['Charcoal Grey', 1]],
  sz:   [['Small', .96], ['Medium', 1], ['Large', 1.04], ['X-Large', 1.08], ['XX-Large', 1.14]],
  pk:   [['Single', 1], ['Pack of 2', 1.9], ['Pack of 3', 2.75], ['Pack of 6', 5.2], ['Pack of 12', 10]],
  set5: [['Set of 3', .6], ['Set of 5', .85], ['Set of 8', 1.2], ['Set of 10', 1.45], ['Set of 12', 1.7]],
  len:  [['1 m', .6], ['1.5 m', .8], ['2 m', 1], ['3 m', 1.45], ['5 m', 2.2]],
  cap:  [['32GB', .6], ['64GB', 1], ['128GB', 1.75], ['256GB', 3], ['512GB', 5.2]],
  pwr:  [['5000mAh', .55], ['10000mAh', 1], ['20000mAh', 1.7], ['30000mAh', 2.4], ['40000mAh', 3.1]],
  phone:[['Samsung Galaxy A-Series', 1], ['Infinix Hot Series', .95], ['Tecno Spark Series', .95], ['Xiaomi Redmi Series', 1], ['iPhone 11-15', 1.3]],
  bike: [['Honda CD70', .95], ['Honda CG125', 1], ['Suzuki GS150', 1.15], ['Yamaha YBR125', 1.2], ['Road Prince 100cc', .95]],
  tier: [['Basic', .7], ['Standard', 1], ['Plus', 1.25], ['Premium', 1.6], ['Pro', 2.1]],
  dc:   [['Sage Green', 1], ['Cream', 1], ['Terracotta', 1.02], ['Navy', 1.03], ['Blush Pink', 1]],
  wd:   [['Walnut', 1.04], ['Natural Oak', 1], ['White', 1], ['Matte Black', 1.03], ['Teak', 1.08]],
  inch: [['12 inch', .55], ['16 inch', .8], ['20 inch', 1], ['24 inch', 1.3], ['30 inch', 1.75]],
  rug:  [['3 x 5 ft', .6], ['4 x 6 ft', 1], ['5 x 7 ft', 1.5], ['6 x 9 ft', 2.4], ['8 x 10 ft', 3.8]],
  cm:   [['18 cm', .7], ['22 cm', .85], ['24 cm', 1], ['26 cm', 1.12], ['28 cm', 1.3]],
  lit:  [['500ml', .55], ['750ml', .75], ['1 Litre', 1], ['1.2 Litre', 1.15], ['2 Litre', 1.6]],
  shade:[['Nude', 1], ['Peach', 1], ['Rose', 1], ['Berry', 1.02], ['Brick Red', 1.02]],
  skin: [['Fair', 1], ['Light Beige', 1], ['Medium Beige', 1], ['Warm Tan', 1.02], ['Deep Tan', 1.02]],
  baby: [['120ml', .7], ['160ml', .85], ['240ml', 1], ['300ml', 1.1], ['360ml', 1.25]],
  age:  [['0-3 Months', 1], ['3-6 Months', 1], ['6-12 Months', 1.03], ['12-18 Months', 1.05], ['18-24 Months', 1.05]],
  dpr:  [['Newborn (0-5 kg)', .95], ['Small (4-8 kg)', 1], ['Medium (6-11 kg)', 1.05], ['Large (9-14 kg)', 1.1], ['XL (12-17 kg)', 1.15]],
  uk:   [['UK 6', 1], ['UK 7', 1], ['UK 8', 1], ['UK 9', 1.02], ['UK 10', 1.02]],
  eu:   [['EU 36', 1], ['EU 37', 1], ['EU 38', 1], ['EU 39', 1.02], ['EU 40', 1.02]],
  kid:  [['2-3 Years', .85], ['4-5 Years', .95], ['6-7 Years', 1], ['8-9 Years', 1.08], ['10-11 Years', 1.15]],
  fab:  [['Off-White', 1], ['Black', 1], ['Sky Blue', 1], ['Charcoal Grey', 1.02], ['Cream', 1]],
  print:[['Sage Floral', 1], ['Mustard Print', 1], ['Navy Geometric', 1.02], ['Coral Block Print', 1.02], ['Ivory Chikankari', 1.1]],
  oz:   [['8 oz', .7], ['12 oz', .85], ['16 oz', 1], ['20 oz', 1.2], ['24 oz', 1.4]],
  hw:   [['6-Piece', .55], ['8-Piece', .75], ['10-Piece', 1], ['12-Piece', 1.25], ['14-Piece', 1.5]],
  inw:  [['6 inch', .6], ['8 inch', .8], ['10 inch', 1], ['12 inch', 1.25], ['15 inch', 1.6]],
  watt: [['500W', .75], ['650W', .9], ['750W', 1], ['850W', 1.15], ['1000W', 1.35]],
  fin:  [['Silver', 1], ['Matte Black', 1.03], ['Antique Brass', 1.05], ['Rose Gold', 1.08], ['Matte Nickel', 1.04]],
  led:  [['5W', .55], ['9W', .8], ['12W', 1], ['18W', 1.5], ['24W', 1.9]],
  way:  [['3-Way', .75], ['4-Way', .9], ['5-Way', 1], ['6-Way', 1.2], ['8-Way', 1.5]],
  gauge:[['1.5 mm', .75], ['2.5 mm', 1], ['4 mm', 1.55], ['6 mm', 2.3], ['10 mm', 3.9]],
  hose: [['10 m', .55], ['15 m', .8], ['20 m', 1], ['30 m', 1.45], ['50 m', 2.3]],
  paint:[['1 Litre', .3], ['4 Litre', 1], ['10 Litre', 2.3], ['18 Litre', 4], ['20 Litre', 4.4]],
  ah:   [['5Ah', .8], ['7Ah', 1], ['9Ah', 1.25], ['12Ah', 1.6], ['14Ah', 2]],
  oil:  [['Havoline 4T', 1], ['Shell Advance AX5', 1.1], ['PSO Carient Plus', .85], ['Castrol Active', 1.12], ['Total Quartz 4T', 1.05]],
  cover:[['Small (70cc)', .85], ['Medium (125cc)', 1], ['Large (150cc)', 1.1], ['XL (200cc)', 1.25], ['XXL (Heavy Bike)', 1.45]],
  scent:[['Vanilla', 1], ['Sandalwood', 1], ['Jasmine', 1], ['Lavender', 1.02], ['Rose', 1.02]],
  plant:[['40 cm', .55], ['60 cm', .8], ['90 cm', 1], ['120 cm', 1.4], ['150 cm', 1.9]],
  jar:  [['8 Jars', .65], ['12 Jars', .85], ['16 Jars', 1], ['20 Jars', 1.2], ['24 Jars', 1.4]],
  kit:  [['3-Piece', .55], ['5-Piece', .8], ['7-Piece', 1], ['9-Piece', 1.25], ['12-Piece', 1.6]],
  brush:[['8-Piece', .6], ['12-Piece', .85], ['15-Piece', 1], ['18-Piece', 1.2], ['24-Piece', 1.55]],
  mls:  [['15ml', .5], ['30ml', 1], ['50ml', 1.5], ['75ml', 2], ['100ml', 2.6]],
  gift: [['Medium Box', .55], ['Large Box', 1], ['Family Box', 1.7], ['Premium Hamper', 2.6], ['Wedding Hamper', 4.2]]
};

// ---------- categories: [id, shop id, SKU prefix, image keys, 20 product types] ----------
// type = [name stem, description, price at multiplier 1, image key, variant set key]
const CATALOG = [
  { cat: 1, shop: 1, pre: 'SWT', types: [
    ['Crispy Desi Ghee Khasta Rewri', 'Crunchy rewri hand-rolled in pure desi ghee with sugar syrup and toasted sesame, made the way Chakwal halwais have done for generations.', 860, 'rewri', 'wt'],
    ['Gur Wali Rewri (Jaggery Coated)', 'Traditional jaggery-coated rewri with a deep caramel flavour, a winter favourite across the Potohar plateau.', 780, 'rewri', 'wt'],
    ['Pista Stuffed Golden Rewri', 'Premium rewri filled with crushed pistachio and cardamom, packed in a gift-ready tin.', 1350, 'rewri', 'wt'],
    ['Classic Pure Ghee Sohan Halwa', 'Slow-cooked sohan halwa with wheat starch, sugar syrup and desi ghee; firm texture with a rich nutty finish.', 1250, 'sohan-halwa', 'wt'],
    ['Almond & Pistachio Sohan Halwa', 'Rich halwa topped with roasted almond and pistachio flakes, a popular wedding and Eid gift.', 1900, 'sohan-halwa', 'wt'],
    ['Multani Sohan Papri', 'Light, crisp Multani-style sohan papri that melts in the mouth, made without artificial colours.', 1050, 'sohan-halwa', 'wt'],
    ['Winter Gajar Ka Halwa (Desi Ghee)', 'Carrot halwa slow-cooked in full-cream milk and desi ghee with khoya and cashew pieces.', 1150, 'sohan-halwa', 'wt'],
    ['Sesame Til Patti Brittle', 'Crunchy hand-pressed sesame and jaggery brittle, naturally rich in calcium and energy.', 920, 'til-patti', 'wt'],
    ['Peanut Gur Patti (Moongphali)', 'Roasted peanuts bound with fresh jaggery, a classic Punjabi winter snack.', 760, 'til-patti', 'wt'],
    ['Traditional Sesame Gajak', 'Layered sesame and jaggery gajak, crisp and fragrant with cardamom.', 880, 'til-patti', 'wt'],
    ['Almond Badam Chikki', 'Almond brittle slow-set in jaggery syrup and packed fresh in food-grade tins.', 1300, 'til-patti', 'wt'],
    ['Desi Ghee Besan Laddu', 'Roasted gram-flour laddu made with desi ghee, cardamom and crushed almonds.', 1150, 'rewri', 'wt'],
    ['Motichoor Laddu (Fresh Boondi)', 'Fine boondi laddu in saffron syrup, soft and fresh, ideal for celebrations.', 1050, 'rewri', 'wt'],
    ['Kaju Katli (Cashew Barfi)', 'Smooth cashew barfi made from whole cashews and minimal sugar with a light silver finish.', 2400, 'sohan-halwa', 'wt'],
    ['Flaky Soan Papdi', 'Thin, flaky layers of sweet gram flour and ghee garnished with pistachio.', 820, 'rewri', 'wt'],
    ['Punjabi Dry Fruit Pinni', 'Traditional winter pinni made with wheat flour, desi ghee, almonds and edible gum.', 1500, 'sohan-halwa', 'wt'],
    ['Energy Dry Fruit Panjiri', 'Nourishing panjiri with makhana, melon seeds and dates, popular in winter and for new mothers.', 1700, 'sohan-halwa', 'wt'],
    ['Khoya Gulab Jamun (Syrup Tin)', 'Soft khoya gulab jamuns in cardamom syrup, sealed in a tin that stays fresh for weeks.', 900, 'rewri', 'wt'],
    ['Assorted Mithai Gift Box', 'Rewri, gajak, laddu and halwa assorted in a ribbon-tied gift box for family occasions.', 1600, 'rewri', 'gift'],
    ['Reduced-Sugar Date Rewri', 'Lightly sweetened rewri made with dates and a touch of jaggery for health-conscious buyers.', 980, 'rewri', 'wt']
  ]},
  { cat: 2, shop: 2, pre: 'MOB', types: [
    ['20W PD Fast Charger (Type-C)', 'Compact 20W Power Delivery wall adapter with over-heat protection, works with iPhone and Android.', 1250, 'fast-charger', 'col'],
    ['33W GaN Fast Charger', 'Cool-running GaN charger delivering 33W fast charging to phones and tablets.', 2400, 'fast-charger', 'col'],
    ['65W GaN Laptop & Phone Charger', 'Dual-port 65W GaN charger that powers a laptop and a phone at the same time.', 4500, 'fast-charger', 'col'],
    ['Braided Type-C to Type-C Cable', 'Tangle-free nylon braided cable with 60W PD support and reinforced connectors.', 650, 'fast-charger', 'len'],
    ['Lightning Charging & Sync Cable', 'Durable lightning cable with fast-charge support and strain-relief connectors.', 750, 'fast-charger', 'len'],
    ['Micro-USB Fast Charge Cable', 'Rugged micro-USB cable for Android phones, power banks and speakers.', 350, 'fast-charger', 'len'],
    ['Heavy Bass Wireless Neckband', 'Magnetic sports neckband with 24-hour playback, deep bass and a clear call mic.', 1850, 'neckband', 'col'],
    ['Bluetooth 5.3 True Wireless Earbuds', 'Low-latency earbuds with touch controls and a pocket charging case.', 2600, 'neckband', 'col'],
    ['Wired Earphones with Mic (3.5mm)', 'In-ear wired earphones with balanced sound, inline mic and tangle-resistant cable.', 450, 'neckband', 'col'],
    ['Over-Ear Wireless Headphones', 'Foldable over-ear headphones with soft cushions and up to 30 hours of playback.', 3600, 'neckband', 'col'],
    ['Slim Power Bank (Dual USB)', 'Slim power bank with dual output, LED indicator and short-circuit protection.', 2800, 'fast-charger', 'pwr'],
    ['9D Tempered Glass Screen Guard', 'Edge-to-edge 9H tempered glass with oleophobic coating and bubble-free fitting.', 350, 'tempered-glass', 'phone'],
    ['Privacy Anti-Spy Tempered Glass', 'Anti-peep screen protector that keeps your display private from side angles.', 650, 'tempered-glass', 'phone'],
    ['Shockproof Clear Back Cover', 'Slim transparent cover with raised edges and reinforced corners for drop protection.', 450, 'tempered-glass', 'phone'],
    ['Leather Flip Wallet Case', 'Magnetic flip case with card slots and a built-in kickstand.', 900, 'tempered-glass', 'phone'],
    ['Magnetic Dashboard Car Phone Holder', 'Strong magnetic car holder with a 360-degree swivel and non-slip base.', 750, 'neckband', 'col'],
    ['Bluetooth Selfie Stick Tripod', 'Extendable selfie stick with detachable Bluetooth remote and fold-out tripod legs.', 1250, 'neckband', 'col'],
    ['Bluetooth Calling Smart Watch', 'AMOLED-style smart watch with calling, heart-rate tracking and sports modes.', 4800, 'neckband', 'col'],
    ['MicroSD Memory Card (Class 10)', 'High-speed Class 10 microSD card for phones, dash cams and CCTV cameras.', 1400, 'fast-charger', 'cap'],
    ['OTG USB Flash Drive', 'Dual-connector flash drive for quick transfer between phone and computer.', 1000, 'fast-charger', 'cap']
  ]},
  { cat: 3, shop: 3, pre: 'GRC', types: [
    ['Pure Buffalo Desi Ghee', 'Slow-churned desi ghee from fresh buffalo milk with a natural granular texture and aroma.', 3300, 'desi-butter', 'gr'],
    ['Fresh White Desi Makhan', 'Hand-churned white butter from local farm milk, delivered cold and fresh.', 1900, 'desi-butter', 'gr'],
    ['Cold-Pressed Mustard Oil (Sarson)', 'Traditional cold-pressed mustard oil, pungent and pure, suited to pickling and cooking.', 1100, 'olive-pickle', 'ml'],
    ['Kallar Kahar Wild Berry Honey (Ber)', 'Raw, unprocessed wild berry honey collected from the Kallar Kahar hills.', 4400, 'wild-honey', 'gr'],
    ['Premium Sidr Honey', 'Thick, aromatic sidr honey with a rich flavour, traditionally valued for wellness.', 6500, 'wild-honey', 'gr'],
    ['Phulai (Acacia) Mountain Honey', 'Light, floral acacia honey harvested in the Potohar region, never heat-treated.', 3800, 'wild-honey', 'gr'],
    ['Chakwal Kahu Olive Pickle', 'Locally harvested olives pickled in cold-pressed mustard oil and spices.', 1600, 'olive-pickle', 'gr'],
    ['Desi Mixed Vegetable Achar', 'Classic mixed achar with carrot, turnip and lime in a spicy mustard-oil masala.', 900, 'olive-pickle', 'gr'],
    ['Lemon & Green Chilli Pickle', 'Tangy sun-matured lemon pickle with green chillies and whole spices.', 850, 'olive-pickle', 'gr'],
    ['Traditional Aam Ka Achar', 'Raw mango pickle in fennel, fenugreek and nigella masala.', 950, 'olive-pickle', 'gr'],
    ['Super Kernel Basmati Rice', 'Long-grain aged basmati that cooks fluffy and fragrant, ideal for biryani and pulao.', 520, 'basmati-rice', 'gr'],
    ['Golden Sella Basmati Rice', 'Parboiled sella basmati with firm, separate grains that do not break while cooking.', 560, 'basmati-rice', 'gr'],
    ['Whole Grain Brown Basmati Rice', 'Unpolished brown basmati rich in fibre with a mild nutty taste.', 480, 'basmati-rice', 'gr'],
    ['Desi Chana Daal (Split Gram)', 'Cleaned, sorted split chickpeas for daal, halwa and kebab mixes.', 360, 'basmati-rice', 'gr'],
    ['Masoor Daal (Red Lentils)', 'Quick-cooking red lentils, polished and stone-free.', 340, 'basmati-rice', 'gr'],
    ['Moong Daal (Washed)', 'Washed yellow moong daal that cooks soft and is light on the stomach.', 420, 'basmati-rice', 'gr'],
    ['Stone-Ground Whole Wheat Atta', 'Chakki-fresh whole wheat flour for soft rotis, milled from local Potohar wheat.', 160, 'basmati-rice', 'gr'],
    ['Pure Desi Gur (Jaggery)', 'Chemical-free sugarcane jaggery blocks for tea, sweets and winter recipes.', 320, 'til-patti', 'gr'],
    ['Raw Walnut Kernels (Akhrot)', 'Fresh light-halves walnut kernels, shelled and packed airtight.', 3200, 'basmati-rice', 'gr'],
    ['Premium Dried Dates (Ajwa Style)', 'Soft, naturally sweet dried dates, packed fresh without preservatives.', 2800, 'basmati-rice', 'gr']
  ]},
  { cat: 4, shop: 9, pre: 'APP', types: [
    ['Handmade Leather Khussa (Men)', 'Hand-stitched leather khussa with a cushioned insole and traditional curled toe.', 2800, 'khussa', 'uk'],
    ['Embroidered Ladies Khussa', 'Colourful hand-embroidered khussa with a soft lining, ideal for festive wear.', 2400, 'khussa', 'eu'],
    ['Peshawari Chappal (Genuine Leather)', 'Classic double-sole Peshawari chappal in full-grain leather.', 3800, 'sandals', 'uk'],
    ['Kolhapuri Style Leather Sandal', 'Handcrafted sandal with braided straps and a flexible leather sole.', 2900, 'sandals', 'uk'],
    ['Wash & Wear Unstitched Fabric (4.5 m)', 'Crease-resistant wash and wear fabric for gents shalwar kameez, soft and durable.', 3500, 'fabric', 'fab'],
    ['Cotton Lawn Unstitched 3-Piece Suit', 'Printed cotton lawn shirt with matching dupatta and trouser fabric.', 4200, 'fabric', 'print'],
    ['Winter Khaddar Unstitched Suit', 'Warm, textured khaddar suit fabric with a soft brushed finish for winter.', 4800, 'fabric', 'print'],
    ['Pashmina-Style Winter Shawl', 'Lightweight, warm shawl with a soft hand-feel and woven border.', 3600, 'shawl', 'dc'],
    ['Wool Blend Gents Shawl', 'Plain wool-blend shawl with fringed edges, easy to drape and warm.', 4200, 'shawl', 'fab'],
    ['Combed Cotton Polo T-Shirt (Men)', 'Breathable combed cotton polo with a ribbed collar and reinforced seams.', 1500, 'polo', 'sz'],
    ['Round Neck Cotton T-Shirt', 'Soft everyday t-shirt in pre-shrunk cotton with a relaxed fit.', 1100, 'polo', 'sz'],
    ['Stitched Cotton Kurta (Men)', 'Ready-to-wear cotton kurta with side pockets and a classic band collar.', 2600, 'kurta', 'sz'],
    ['Ladies Printed Kurti (Stitched)', 'Straight-cut stitched kurti in printed cotton with three-quarter sleeves.', 2300, 'kurta', 'sz'],
    ['Fleece Hooded Sweatshirt', 'Brushed fleece hoodie with a kangaroo pocket and ribbed cuffs.', 3200, 'sweater', 'sz'],
    ['Winter Wool Sweater (Crew Neck)', 'Warm wool-blend sweater with a ribbed hem and neckline.', 3500, 'sweater', 'sz'],
    ['Thermal Inner Wear Set', 'Stretchy thermal top and trouser set that keeps warmth close to the skin.', 1900, 'sweater', 'sz'],
    ['Embroidered Prayer Cap (Topi)', 'Hand-embroidered cotton prayer cap with a comfortable inner lining.', 700, 'cap', 'fab'],
    ['Woollen Winter Cap', 'Fine-knit wool cap with a soft inner lining that stays snug in cold weather.', 650, 'cap', 'col'],
    ['Kids Stitched Shalwar Kameez', 'Soft cotton shalwar kameez for kids with an easy elastic waist.', 1900, 'kurta', 'kid'],
    ['Kids Leather School Shoes', 'Durable black leather school shoes with a cushioned insole and strong grip.', 2200, 'sandals', 'kid']
  ]},
  { cat: 5, shop: 10, pre: 'HWR', types: [
    ['Heavy-Duty Claw Hammer', 'Forged steel head with an anti-slip fibreglass handle and magnetic nail starter.', 950, 'tools', 'oz'],
    ['Chrome Vanadium Spanner Set', 'Combination spanner set in chrome vanadium steel with a roll-up pouch.', 2800, 'tools', 'hw'],
    ['Magnetic-Tip Screwdriver Set', 'Precision screwdriver set with magnetic tips and comfortable grips.', 1100, 'screws', 'hw'],
    ['Adjustable Wrench (Drop Forged)', 'Smooth-adjusting wrench with a laser-marked scale and chrome finish.', 850, 'tools', 'inw'],
    ['Steel Measuring Tape (Auto Lock)', 'Impact-resistant case with a bold, easy-to-read blade and belt clip.', 450, 'tools', 'len'],
    ['Electric Impact Drill Machine', 'Variable-speed impact drill with keyless chuck and reverse function.', 6800, 'drill', 'watt'],
    ['Angle Grinder (4 inch)', 'Powerful angle grinder with a side handle and adjustable guard.', 5200, 'drill', 'watt'],
    ['Flexible PVC Garden Hose Pipe', 'Kink-resistant garden hose with brass fittings and UV-stabilised walls.', 2200, 'tap', 'hose'],
    ['Interior Emulsion Wall Paint', 'Smooth, washable matt emulsion with low odour and good coverage.', 2600, 'paint', 'paint'],
    ['Weather-Shield Exterior Paint', 'Weather-resistant exterior paint that resists algae, dust and heavy sun.', 3400, 'paint', 'paint'],
    ['Clear Gloss Wood Varnish', 'Quick-drying wood varnish that protects and brings out natural grain.', 1500, 'paint', 'paint'],
    ['Paint Roller & Brush Set', 'Roller frame, tray and brushes for smooth, streak-free painting.', 900, 'paint', 'kit'],
    ['Mortise Door Lock Set', 'Heavy-duty mortise lock set with three keys and a smooth latch.', 3800, 'lock', 'fin'],
    ['Stainless Steel Padlock', 'Rust-proof stainless padlock with a hardened shackle and two keys.', 650, 'lock', 'inw'],
    ['Stainless Door Hinges Pack', 'Ball-bearing stainless hinges for smooth and quiet door movement.', 520, 'lock', 'pk'],
    ['Energy-Saving LED Bulb (Cool White)', 'Long-life 6500K LED bulb with instant start and no flicker.', 280, 'bulb', 'led'],
    ['LED Batten Tube Light Fixture', 'Slim LED batten with even light and low power consumption.', 1300, 'bulb', 'led'],
    ['Surge-Protected Extension Board', 'Extension board with individual switches, surge protection and a 3 m cable.', 1250, 'wire', 'way'],
    ['Pure Copper Electrical Wire (90 m Coil)', 'Flexible copper wiring with fire-retardant PVC insulation for home circuits.', 7800, 'wire', 'gauge'],
    ['Stainless Steel Pillar Tap', 'Corrosion-resistant stainless tap with a ceramic cartridge for drip-free operation.', 1450, 'tap', 'fin']
  ]},
  { cat: 6, shop: 5, pre: 'AUT', types: [
    ['LED Projector Headlight Bulb', 'Ultra-bright 6500K LED headlight with an aluminium heatsink and anti-glare lens.', 1650, 'bike-headlight', 'bike'],
    ['Chain & Sprocket Kit (Heavy Link)', 'Heat-treated carbon steel chain and sprocket set for smooth torque transfer.', 2400, 'bike-chain', 'bike'],
    ['Premium 4T 20W-50 Motorcycle Engine Oil (1L)', 'Mineral 4-stroke engine oil engineered for hot Pakistani conditions with strong clutch grip.', 1150, 'bike-oil', 'oil'],
    ['All-Weather Waterproof Bike Cover', 'UV-resistant silver-coated cover with windproof straps and elastic hem.', 850, 'bike-cover', 'cover'],
    ['Front Disc Brake Pad Set', 'Low-noise, long-life brake pads with strong initial bite.', 780, 'bike-chain', 'bike'],
    ['Clutch Plate Kit', 'Complete friction plate kit for smooth engagement and a longer clutch life.', 1450, 'bike-chain', 'bike'],
    ['Iridium Tip Spark Plug', 'Easy-start spark plug with stable ignition and improved fuel economy.', 420, 'bike-headlight', 'bike'],
    ['High-Flow Air Filter Element', 'Washable air filter element that improves airflow and protects the engine.', 380, 'bike-cover', 'bike'],
    ['Rear Shock Absorber (Pair)', 'Gas-charged rear shock absorbers for a stable and comfortable ride.', 3400, 'bike-chain', 'bike'],
    ['Soft Rubber Handlebar Grips', 'Anti-vibration handlebar grips with a comfortable, non-slip surface.', 520, 'bike-cover', 'col'],
    ['Chrome Side Mirror (Pair)', 'Wide-angle chrome mirrors with adjustable arms and a clear reflection.', 900, 'bike-headlight', 'bike'],
    ['LED Indicator Light Set', 'Bright LED indicators with a quick-flash response and easy plug-in wiring.', 650, 'bike-headlight', 'bike'],
    ['Full Face Motorcycle Helmet', 'Impact-absorbing full face helmet with a clear visor and soft cheek pads.', 4200, 'bike-cover', 'sz'],
    ['Padded Riding Gloves', 'Breathable riding gloves with knuckle protection and a touch-screen fingertip.', 1100, 'bike-cover', 'sz'],
    ['Heavy-Duty Chain Lock', 'Hardened steel chain lock with a pick-resistant barrel and padded sleeve.', 1250, 'bike-chain', 'len'],
    ['12V Maintenance-Free Bike Battery', 'Sealed maintenance-free battery with strong cranking power.', 3200, 'bike-oil', 'ah'],
    ['Chain Lubricant Spray', 'Water-resistant chain lube that reduces wear, noise and rust.', 650, 'bike-oil', 'ml'],
    ['Car Wash Shampoo with Wax', 'pH-balanced car shampoo that cleans and leaves a glossy wax shine.', 780, 'bike-oil', 'ml'],
    ['Microfibre Cleaning Cloth Pack', 'Ultra-soft, lint-free microfibre cloths for bikes, cars and glass.', 560, 'bike-cover', 'pk'],
    ['Dashboard Polish & Protectant', 'UV-protecting dashboard polish with a clean, non-greasy matt finish.', 690, 'bike-oil', 'ml']
  ]},
  { cat: 7, shop: 6, pre: 'DEC', types: [
    ['Carved Wooden Wall Clock', 'Hand-carved wooden wall clock with a silent sweep movement and antique gold numerals.', 3200, 'wall-clock', 'inch'],
    ['Modern Silent Sweep Wall Clock', 'Minimal wall clock with a quiet quartz movement and easy-read dial.', 1800, 'wall-clock', 'inch'],
    ['Warm White LED Fairy String Lights', 'Copper wire fairy lights with a USB plug and eight lighting modes.', 680, 'fairy-lights', 'len'],
    ['Waterfall Curtain Fairy Lights', 'Twinkling curtain lights for windows, backdrops and festive decor.', 1100, 'fairy-lights', 'len'],
    ['Glazed Ceramic Flower Vase', 'Handcrafted ceramic vase in earthy glazes, ideal for dried grass and fresh flowers.', 1450, 'ceramic-vase', 'inch'],
    ['Hand-Painted Terracotta Pot Set', 'Rustic terracotta planters with drainage holes and matching saucers.', 1200, 'ceramic-vase', 'set5'],
    ['Pampas Grass Dried Bouquet', 'Naturally dried pampas grass bouquet that adds soft texture to any corner.', 1500, 'ceramic-vase', 'pk'],
    ['Geometric Woven Floor Rug', 'High-density woven rug with ethnic diamond motifs and a non-slip backing.', 4500, 'floor-rug', 'rug'],
    ['Plush Shaggy Living Room Carpet', 'Ultra-soft shaggy carpet that adds warmth and comfort underfoot.', 5600, 'floor-rug', 'rug'],
    ['Anti-Slip Entrance Door Mat', 'Absorbent, dirt-trapping door mat with a rubber back.', 750, 'floor-rug', 'rug'],
    ['Velvet Cushion Covers (Pair)', 'Soft velvet covers with a hidden zipper and a rich colour that stays vivid.', 1300, 'floor-rug', 'dc'],
    ['Blackout Window Curtains (Pair)', 'Thick blackout curtains with eyelet tops that block light and reduce heat.', 4800, 'floor-rug', 'dc'],
    ['Wooden Base Bedside Table Lamp', 'Warm-glow lamp with a wooden base and a fabric shade.', 2900, 'fairy-lights', 'dc'],
    ['Framed Canvas Wall Art', 'Printed canvas art with a lightweight frame and a ready-to-hang hook.', 2200, 'wall-clock', 'inch'],
    ['Round Gold Frame Decorative Mirror', 'Round wall mirror with a slim gold metal frame and a clear glass surface.', 3900, 'wall-clock', 'inch'],
    ['Floating Wall Shelf Set (3 Pieces)', 'Easy-mount floating shelves with hidden brackets and a smooth finish.', 2400, 'wall-clock', 'wd'],
    ['Photo Frame Collage Set', 'Gallery-style frame collection for family photos with mounting templates.', 1900, 'wall-clock', 'wd'],
    ['Scented Soy Candle Jar', 'Clean-burning soy wax candle in a reusable glass jar.', 950, 'ceramic-vase', 'scent'],
    ['Bamboo Wind Chime', 'Handcrafted bamboo wind chime with a soft, soothing tone.', 800, 'ceramic-vase', 'pk'],
    ['Artificial Potted Indoor Plant', 'Realistic artificial plant in a ceramic-look pot that needs no watering.', 1650, 'ceramic-vase', 'plant']
  ]},
  { cat: 8, shop: 6, pre: 'KIT', types: [
    ['360 Revolving Spice Rack Carousel', 'Rotating countertop spice tower with glass jars, sprinkler caps and a smooth bearing.', 2600, 'spice-rack', 'jar'],
    ['Wall-Mount Spice Organizer', 'Space-saving wall organizer with labelled jars for small kitchens.', 1800, 'spice-rack', 'jar'],
    ['Granite Non-Stick Frying Pan', 'Scratch-resistant granite coating that needs less oil, with a stay-cool handle.', 2950, 'frying-pan', 'cm'],
    ['Deep Non-Stick Karahi with Glass Lid', 'Deep karahi for curries and frying, compatible with gas and induction.', 3400, 'frying-pan', 'cm'],
    ['Hard-Anodized Cookware Set', 'Durable non-stick cookware set with tempered glass lids and cool-touch handles.', 12500, 'frying-pan', 'kit'],
    ['Stainless Steel Pressure Cooker', 'Heavy-gauge pressure cooker with a safety valve and an induction-ready base.', 5200, 'frying-pan', 'lit'],
    ['Double-Wall Vacuum Thermal Flask', 'Stainless steel flask that keeps tea hot for 18 hours and drinks cold for 24.', 1850, 'thermal-flask', 'lit'],
    ['Insulated Stainless Lunch Box', 'Leak-proof insulated lunch box with removable compartments.', 1500, 'thermal-flask', 'lit'],
    ['Stainless Steel Sports Water Bottle', 'Single-hand-opening bottle in food-grade steel with a leak-proof lid.', 1100, 'thermal-flask', 'lit'],
    ['Glass Food Storage Containers', 'Borosilicate glass containers with airtight lids, safe for oven and microwave.', 2100, 'spice-rack', 'set5'],
    ['Airtight Kitchen Canisters', 'Stackable airtight canisters that keep spices, pulses and tea fresh.', 1600, 'spice-rack', 'set5'],
    ['Acacia Wood Chopping Board', 'Sturdy acacia chopping board with a juice groove and carry handle.', 1250, 'frying-pan', 'inch'],
    ['Stainless Steel Chef Knife', 'Razor-sharp chef knife with an ergonomic handle and a balanced blade.', 1700, 'frying-pan', 'inw'],
    ['Stainless Steel Electric Kettle', 'Fast-boil electric kettle with auto shut-off and boil-dry protection.', 3600, 'thermal-flask', 'lit'],
    ['Multi-Function Hand Blender', 'Powerful hand blender with chopper and whisk attachments.', 4200, 'frying-pan', 'tier'],
    ['Two-Tier Dish Drying Rack', 'Rust-proof two-tier rack with a drip tray and a cutlery holder.', 3100, 'spice-rack', 'tier'],
    ['Microfibre Kitchen Towels', 'Quick-drying, lint-free kitchen towels that clean without streaks.', 650, 'spice-rack', 'pk'],
    ['Stainless Steel Tea Set (Cups & Saucers)', 'Elegant double-wall tea set that keeps chai hot and cool to hold.', 2800, 'thermal-flask', 'pk'],
    ['Silicone Spatula & Utensil Set', 'Heat-resistant silicone utensils that are gentle on non-stick surfaces.', 1400, 'frying-pan', 'kit'],
    ['Ceramic Dinner Set (Glazed)', 'Chip-resistant glazed ceramic dinner set with matching plates and bowls.', 8800, 'spice-rack', 'kit']
  ]},
  { cat: 9, shop: 7, pre: 'COS', types: [
    ['All-in-One Professional Makeup Kit', 'Multi-shade palette with matte and shimmer eyeshadows, blush, contour and a built-in mirror.', 3400, 'makeup-kit', 'tier'],
    ['Matte & Shimmer Eyeshadow Palette', 'Highly pigmented eyeshadows with a smooth, blendable formula.', 1800, 'makeup-kit', 'tier'],
    ['Velvet Matte Long-Lasting Lipstick', 'Smudge-proof matte lipstick enriched with Vitamin E for comfortable all-day wear.', 650, 'lipstick-set', 'shade'],
    ['Creamy Satin Lipstick', 'Creamy lipstick with a satin finish that hydrates and looks natural.', 700, 'lipstick-set', 'shade'],
    ['Lip Gloss & Liner Duo', 'Non-sticky gloss paired with a matching long-wear liner.', 780, 'lipstick-set', 'shade'],
    ['Aloe Vera & Tea Tree Herbal Face Wash', 'Sulfate-free daily foam cleanser to help control acne and excess oil.', 750, 'face-wash', 'bml'],
    ['Vitamin C Brightening Face Wash', 'Gentle citrus face wash that leaves skin refreshed and glowing.', 890, 'face-wash', 'bml'],
    ['Charcoal Deep Cleansing Face Wash', 'Activated charcoal wash that lifts dirt and pollution from pores.', 820, 'face-wash', 'bml'],
    ['Hydrating Daily Moisturizer SPF 30', 'Light, non-greasy moisturizer with UV protection for everyday use.', 1400, 'face-wash', 'bml'],
    ['10% Niacinamide Face Serum', 'Lightweight serum that helps refine pores and even out skin tone.', 1800, 'face-wash', 'mls'],
    ['Hyaluronic Acid Hydrating Serum', 'Deep-hydration serum that plumps and smooths fine lines.', 2100, 'face-wash', 'mls'],
    ['Sunscreen SPF 50 PA+++', 'Broad-spectrum sunscreen with a lightweight, no-white-cast finish.', 1600, 'face-wash', 'bml'],
    ['HD Full Coverage Liquid Foundation', 'Buildable full-coverage foundation with a natural matte finish.', 1900, 'makeup-kit', 'skin'],
    ['Waterproof Smudge-Proof Kajal', 'Intense kajal that lasts for hours and stays sharp without smudging.', 450, 'lipstick-set', 'shade'],
    ['Volume Lash Mascara', 'Lengthening mascara that adds volume without clumping.', 950, 'makeup-kit', 'tier'],
    ['Professional Makeup Brush Set', 'Soft synthetic brushes for face and eyes, with a travel pouch.', 2400, 'makeup-kit', 'brush'],
    ['Beauty Blending Sponge Set', 'Latex-free blending sponges that give a smooth, airbrushed finish.', 800, 'makeup-kit', 'pk'],
    ['Argan Hair Oil', 'Nourishing hair oil that tames frizz and adds natural shine.', 1250, 'face-wash', 'bml'],
    ['Keratin Smooth Shampoo', 'Sulfate-free shampoo that smooths and strengthens dry hair.', 1500, 'face-wash', 'bml'],
    ['Rose Water Face Mist', 'Cooling rose water mist that tones and refreshes through the day.', 650, 'face-wash', 'bml']
  ]},
  { cat: 10, shop: 8, pre: 'BAB', types: [
    ['Anti-Colic Glass Baby Feeding Bottle', 'Borosilicate glass bottle with an orthodontic nipple and anti-colic air valve.', 1250, 'baby-feeder', 'baby'],
    ['BPA-Free PP Baby Feeding Bottle', 'Lightweight, shatter-resistant bottle with a wide neck for easy cleaning.', 890, 'baby-feeder', 'baby'],
    ['Silicone Fruit Teether & Pacifier Set', 'BPA-free feeder pacifier with a hygiene cap that soothes teething gums.', 650, 'baby-pacifier', 'age'],
    ['Orthodontic Silicone Pacifier', 'Soft orthodontic pacifier shaped to support natural oral development.', 480, 'baby-pacifier', 'age'],
    ['Cooling Baby Teething Ring', 'Soft silicone teething ring that can be chilled to relieve sore gums.', 520, 'baby-pacifier', 'age'],
    ['Pure Water Hypoallergenic Baby Wipes', 'Alcohol-free wipes with pure water and chamomile for delicate skin.', 950, 'baby-wipes', 'pk'],
    ['Fragrance-Free Sensitive Baby Wipes', 'Extra-thick fragrance-free wipes safe for newborns and sensitive skin.', 880, 'baby-wipes', 'pk'],
    ['Baby Diapers (Pants Style)', 'Ultra-absorbent pull-up diapers with a stretch waist and 12-hour dryness.', 2400, 'baby-wipes', 'dpr'],
    ['Baby Diapers (Tape Style)', 'Soft tape diapers with a wetness indicator and leak guard.', 2200, 'baby-wipes', 'dpr'],
    ['Tear-Free Baby Shampoo & Body Wash', 'Mild tear-free formula that cleanses gently without drying.', 780, 'baby-wipes', 'bml'],
    ['Shea & Almond Baby Lotion', 'Rich lotion with shea butter and almond oil for soft, moisturised skin.', 850, 'baby-wipes', 'bml'],
    ['Talc-Free Baby Powder', 'Gentle cornstarch powder that keeps skin dry and fresh.', 620, 'baby-wipes', 'bml'],
    ['Diaper Rash Cream', 'Zinc oxide barrier cream that soothes and protects irritated skin.', 720, 'baby-wipes', 'mls'],
    ['Feeding Bib & Spoon Set', 'Waterproof bib with a food catcher and soft-tip baby spoons.', 900, 'baby-feeder', 'pk'],
    ['Suction Silicone Baby Plate', 'Non-slip silicone plate with a strong suction base and divided sections.', 1100, 'baby-feeder', 'pk'],
    ['Spill-Proof Sippy Cup with Handles', 'Leak-proof sippy cup with soft spout and easy-grip handles.', 1050, 'baby-feeder', 'baby'],
    ['Baby Nail Clipper & Grooming Kit', 'Safe grooming kit with rounded clippers, comb and brush.', 850, 'baby-pacifier', 'pk'],
    ['Reusable Maternity Nursing Pads', 'Soft, washable nursing pads with leak-proof layers.', 950, 'baby-wipes', 'pk'],
    ['Manual Breast Pump', 'Comfortable manual pump with soft silicone cushion and easy assembly.', 3400, 'baby-feeder', 'tier'],
    ['Cotton Muslin Swaddle Blanket', 'Breathable muslin swaddle that stays soft after repeated washing.', 1400, 'baby-wipes', 'pk']
  ]}
];

const IMAGE_EXT = {
  // existing photographs (.jpg)
  'rewri': 'jpg', 'sohan-halwa': 'jpg', 'til-patti': 'jpg', 'fast-charger': 'jpg', 'neckband': 'jpg', 'tempered-glass': 'jpg',
  'desi-butter': 'jpg', 'olive-pickle': 'jpg', 'wild-honey': 'jpg', 'basmati-rice': 'jpg', 'bike-headlight': 'jpg', 'bike-chain': 'jpg',
  'bike-oil': 'jpg', 'bike-cover': 'jpg', 'wall-clock': 'jpg', 'fairy-lights': 'jpg', 'ceramic-vase': 'jpg', 'floor-rug': 'jpg',
  'spice-rack': 'jpg', 'frying-pan': 'jpg', 'thermal-flask': 'jpg', 'makeup-kit': 'jpg', 'lipstick-set': 'jpg', 'face-wash': 'jpg',
  'baby-feeder': 'jpg', 'baby-pacifier': 'jpg', 'baby-wipes': 'jpg',
  // new illustrations generated by generate_apparel_hardware_svgs.js (.svg)
  'khussa': 'svg', 'sandals': 'svg', 'fabric': 'svg', 'shawl': 'svg', 'polo': 'svg', 'kurta': 'svg', 'sweater': 'svg', 'cap': 'svg',
  'tools': 'svg', 'screws': 'svg', 'drill': 'svg', 'tap': 'svg', 'paint': 'svg', 'lock': 'svg', 'bulb': 'svg', 'wire': 'svg'
};

function slugify(s) {
  return s.toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 200);
}
function sqlStr(s) { return "'" + String(s).replace(/\\/g, '\\\\').replace(/'/g, "''") + "'"; }
function roundPrice(v) { return v >= 3000 ? Math.round(v / 50) * 50 : Math.round(v / 10) * 10; }

const rows = [];
const usedSlugs = new Set();
const usedNames = new Set();
const perCategory = {};

for (const c of CATALOG) {
  if (c.types.length !== 20) throw new Error(`Category ${c.cat} must have exactly 20 product types`);
  let n = 0;
  for (const [stem, desc, basePrice, imgKey, setKey] of c.types) {
    const variants = SETS[setKey];
    if (!variants || variants.length !== 5) throw new Error('Bad variant set ' + setKey);
    if (!IMAGE_EXT[imgKey]) throw new Error('Missing image ext for ' + imgKey);
    for (const [label, mult] of variants) {
      n++;
      const id = 1000 + (c.cat - 1) * 100 + n;
      const name = `${stem} (${label})`;
      if (name.length > 200) throw new Error('Name too long: ' + name);
      if (usedNames.has(name)) throw new Error('Duplicate name: ' + name);
      usedNames.add(name);

      let slug = slugify(name);
      if (usedSlugs.has(slug)) slug = `${slug}-${id}`;
      usedSlugs.add(slug);

      const price = roundPrice(basePrice * mult);
      let sale = null;
      if (rand() < 0.55) {
        const f = [0.95, 0.92, 0.9, 0.88, 0.85, 0.82][Math.floor(rand() * 6)];
        sale = roundPrice(price * f);
        if (sale >= price) sale = price - 10;
      }

      const tier = price < 500 ? 0 : price < 1500 ? 1 : price < 3000 ? 2 : price < 6000 ? 3 : 4;
      const [lo, hi] = [[60, 200], [25, 100], [10, 50], [6, 28], [3, 14]][tier];
      const threshold = [10, 8, 5, 4, 3][tier];
      let stock = lo + Math.floor(rand() * (hi - lo + 1));
      const roll = rand();
      if (roll < 0.012) stock = 0;                                   // a few sold-out items
      else if (roll < 0.05) stock = Math.max(1, threshold - Math.floor(rand() * 3)); // a few low-stock items

      rows.push({
        id, shop_id: c.shop, category_id: c.cat, name, slug,
        description: `${desc} Listing option: ${label}.`,
        sku: `${c.pre}-${6000 + n}`, price, sale_price: sale, stock_qty: stock,
        low_stock_threshold: threshold, image_url: `/images/products/${imgKey}.${IMAGE_EXT[imgKey]}`, is_active: 1
      });
    }
  }
  perCategory[c.cat] = n;
}

if (rows.length !== 1000) throw new Error('Expected 1000 rows, got ' + rows.length);
Object.entries(perCategory).forEach(([k, v]) => { if (v !== 100) throw new Error(`Category ${k} has ${v}`); });

// Make sure none of the new names collide with the original sample products in seed.sql
const seedPath = path.join(__dirname, 'seed.sql');
const seedSql = fs.readFileSync(seedPath, 'utf8');
const BEGIN = '-- >>> BEGIN 1000-PRODUCT CATALOG EXPANSION';
const END = '-- <<< END 1000-PRODUCT CATALOG EXPANSION';
const baseSeed = seedSql.includes(BEGIN) ? seedSql.slice(0, seedSql.indexOf(BEGIN)).replace(/\s+$/, '\n') : seedSql;
for (const r of rows) {
  if (baseSeed.includes(sqlStr(r.name))) throw new Error('Name already exists in seed.sql: ' + r.name);
}

// ---------- SQL output ----------
const HASH = '$2b$10$5IlSM7n2YrgZxFqBzxk0r.J37heZ4FDHmMqfWijyNXj/zeubve9wu'; // same hash as the other seed users (Password@123)
let sql = '';
sql += `-- Two extra approved shops so the Apparel & Footwear and Home & Hardware categories have a visible storefront.\n`;
sql += `-- (Existing shop 4 stays 'pending' so the vendor-approval demo keeps working.)\n`;
sql += `INSERT INTO users (id, name, email, phone, password_hash, role, status, language, failed_cod_count, is_high_risk) VALUES\n`;
sql += `(14, 'Sana Iqbal (Chakwal Fashion & Footwear)', 'sana.fashion@uocmarketplace.pk', '03091112233', '${HASH}', 'seller', 'active', 'en', 0, 0),\n`;
sql += `(15, 'Rana Ejaz (Chakwal Hardware Mart)', 'rana.hardware@uocmarketplace.pk', '03092223344', '${HASH}', 'seller', 'active', 'en', 0, 0)\n`;
sql += `ON DUPLICATE KEY UPDATE name=VALUES(name), phone=VALUES(phone), status=VALUES(status);\n\n`;
sql += `INSERT INTO shops (id, seller_id, name, slug, description, address, phone, approval_status, avg_rating, total_reviews) VALUES\n`;
sql += `(9, 14, 'Chakwal Fashion & Footwear House', 'chakwal-fashion-footwear', 'Handmade khussa, peshawari chappal, unstitched fabrics, shawls and ready-to-wear for the whole family.', 'Shop #9, Chappar Bazaar, Chakwal', '03091112233', 'approved', 4.70, 17),\n`;
sql += `(10, 15, 'Chakwal Hardware & Tools Mart', 'chakwal-hardware-tools-mart', 'Hand tools, power tools, paints, locks, lighting and electrical supplies for homes and workshops.', 'Shop #31, Talagang Road Hardware Market, Chakwal', '03092223344', 'approved', 4.60, 12)\n`;
sql += `ON DUPLICATE KEY UPDATE name=VALUES(name), description=VALUES(description), address=VALUES(address), phone=VALUES(phone), approval_status=VALUES(approval_status);\n\n`;

const cols = 'id, shop_id, category_id, name, slug, description, sku, price, sale_price, stock_qty, low_stock_threshold, image_url, is_active';
const upd = 'name=VALUES(name), slug=VALUES(slug), description=VALUES(description), price=VALUES(price), sale_price=VALUES(sale_price), stock_qty=VALUES(stock_qty), low_stock_threshold=VALUES(low_stock_threshold), image_url=VALUES(image_url), is_active=VALUES(is_active)';
const CHUNK = 50;
for (let i = 0; i < rows.length; i += CHUNK) {
  const chunk = rows.slice(i, i + CHUNK);
  sql += `INSERT INTO products (${cols}) VALUES\n`;
  sql += chunk.map(r =>
    `(${r.id}, ${r.shop_id}, ${r.category_id}, ${sqlStr(r.name)}, ${sqlStr(r.slug)}, ${sqlStr(r.description)}, ${sqlStr(r.sku)}, ${r.price.toFixed(2)}, ${r.sale_price === null ? 'NULL' : r.sale_price.toFixed(2)}, ${r.stock_qty}, ${r.low_stock_threshold}, ${sqlStr(r.image_url)}, ${r.is_active})`
  ).join(',\n');
  sql += `\nON DUPLICATE KEY UPDATE ${upd};\n\n`;
}

const header = `-- ========================================================\n-- 1,000-product catalog expansion (100 per category x 10 categories)\n-- Generated by database/generate_1000_products.js - do not edit by hand.\n-- Idempotent: uses fixed ids 1001-2000 with ON DUPLICATE KEY UPDATE.\n-- ========================================================\nUSE uoc_marketplace;\n\n`;
fs.writeFileSync(path.join(__dirname, 'seed_1000_products.sql'), header + sql);

const appended = `${baseSeed.replace(/\s+$/, '')}\n\n${BEGIN} (generated) ---------------------------\n${sql}${END} ---------------------------\n`;
fs.writeFileSync(seedPath, appended);

console.log(`Generated ${rows.length} products across ${Object.keys(perCategory).length} categories.`);
console.log('Wrote database/seed_1000_products.sql and appended the block to database/seed.sql');
