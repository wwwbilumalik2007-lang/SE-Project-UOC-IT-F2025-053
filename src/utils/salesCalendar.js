/**
 * Sales Calendar Engine
 * Manages annual recurring sales:
 * - 8.8 Flash Carnival: Aug 8 - Aug 10 (3 days)
 * - 14 August Azadi Sale: Aug 14 - Aug 16 (3 days)
 * - 9.9 Super Bazaar: Sep 9 - Sep 11 (3 days)
 * - 11.11 Shopping Festival: Nov 11 - Nov 13 (3 days)
 * - 12.12 Mega Sale: Dec 12 - Dec 14 (3 days)
 * - Eid-ul-Fitr Grand Mela: 3 days
 * - Eid-ul-Adha Big Savings: 3 days
 * - New Year (Jan 1), Pakistan Day (Mar 23), Ramadan Kareem (7 days), Black Friday (4th Friday of Nov)
 * The admin can change every one of these from Admin > Sales (dates, name, discount, categories, on/off).
 * 
 * Rules:
 * 1. Exactly 3 days before start: Pre-sale countdown runs ('pre_sale')
 * 2. Exactly 3 days of active sale: Sale is live, discounts active, voucher available ('active')
 * 3. Outside these windows: No sale active, regular prices, voucher unavailable, counter at 00:00:00:00 ('idle')
 */

const CAMPAIGNS = [
  {
    id: '88',
    name: '8.8 Flash Carnival',
    month: 8,
    day: 8,
    durationDays: 3,
    voucher: '88FLASH',
    discountVal: '10% OFF',
    isAzadi: false,
    badge: '✨ 8.8 MEGA FLASH CARNIVAL • 3 DAYS ONLY',
    badgeUrdu: '✨ 8.8 میگا فلیش کارنیول • 3 دن کی خصوصی چھوٹ',
    title: '✨ 8.8 Mega Flash Savings Carnival',
    titleUrdu: '✨ 8.8 میگا فلیش شاپنگ کارنیول',
    desc: 'Mid-summer 72-hour flash blowout across all superstore categories!',
    descUrdu: 'موسم گرما کا 72 گھنٹے کا فلیش کارنیول! تمام کیٹیگریز پر زبردست بچت۔'
  },
  {
    id: 'azadi',
    name: '14 August Azadi Sale',
    month: 8,
    day: 14,
    durationDays: 3,
    voucher: 'AZADI14',
    discountVal: '14% OFF',
    isAzadi: true,
    badge: '🇵🇰 14 AUGUST AZADI MEGA SALE • GREEN & WHITE CELEBRATION',
    badgeUrdu: '🇵🇰 14 اگست یوم آزادی گرینڈ میگا سیل • جشن آزادی مبارک',
    title: '🇵🇰 14 August Azadi Mega Sale',
    titleUrdu: '🇵🇰 14 اگست جشن آزادی گرینڈ میگا سیل',
    desc: 'Celebrate Pakistan Independence Day with nationwide savings and free delivery!',
    descUrdu: 'جشن آزادی پاکستان شاندار بچت اور پورے پاکستان میں مفت ترسیل کے ساتھ منائیں!'
  },
  {
    id: '99',
    name: '9.9 Super Bazaar',
    month: 9,
    day: 9,
    durationDays: 3,
    voucher: '99SUPER',
    discountVal: '12% OFF',
    isAzadi: false,
    badge: '🎉 9.9 SUPER SHOPPING DAY • 3 DAYS ONLY',
    badgeUrdu: '🎉 9.9 سپر شاپنگ ڈے اور کلیئرنس کارنیول',
    title: '🎉 9.9 Super Shopping Day & Clearance',
    titleUrdu: '🎉 9.9 سپر شاپنگ ڈے اور کلیئرنس سیل',
    desc: 'Super bazaar clearance carnival on authentic Chakwal Rewri, home decor, cookware & auto care.',
    descUrdu: 'ہوم ڈیکور، چکوال کی مشہور ریوڑی، کچن ویئر اور بائیک لوازمات پر سالانہ کلیئرنس کارنیول۔'
  },
  {
    id: '1111',
    name: '11.11 Shopping Festival',
    month: 11,
    day: 11,
    durationDays: 3,
    voucher: '1111SALE',
    discountVal: '20% OFF',
    isAzadi: false,
    badge: '⚡ 11.11 BIGGEST SHOPPING FESTIVAL • 3 DAYS ONLY',
    badgeUrdu: '⚡ 11.11 سال کا سب سے بڑا شاپنگ فیسٹیول • صرف 3 دن',
    title: '⚡ 11.11 Biggest Shopping Festival',
    titleUrdu: '⚡ 11.11 سب سے بڑا شاپنگ فیسٹیول',
    desc: 'Annual biggest shopping festival with massive flash savings across all items.',
    descUrdu: 'سال کا سب سے بڑا شاپنگ فیسٹیول! بائیک آٹو کیئر، بیبی کیئر اور سوغات پر خصوصی فلیش ڈیلز۔'
  },
  {
    id: '1212',
    name: '12.12 Mega Sale',
    month: 12,
    day: 12,
    durationDays: 3,
    voucher: '1212MEGA',
    discountVal: '15% OFF',
    isAzadi: false,
    badge: '🔥 12.12 YEAR-END MEGA SALE • 3 DAYS ONLY',
    badgeUrdu: '🔥 12.12 سال کی سب سے بڑی گرینڈ میگا سیل • صرف 3 دن',
    title: '🔥 12.12 Grand Year-End Mega Sale',
    titleUrdu: '🔥 12.12 سال کی سب سے بڑی گرینڈ میگا سیل',
    desc: 'Massive discounts across bike parts, cosmetics, authentic Chakwal Rewri & living essentials.',
    descUrdu: 'موٹر بائیک پارٹس، میک اپ، ہوم ڈیکور اور چکوال کی مشہور ریوڑی پر 50٪ تک بڑی چھوٹ!'
  },
  {
    id: 'eidfitr',
    name: 'Eid-ul-Fitr Grand Mela',
    isLunar: true,
    annualDates: { 2026: '2026-03-20', 2027: '2027-03-09', 2028: '2028-02-26' },
    durationDays: 3,
    voucher: 'EIDMUBARAK',
    discountVal: '15% OFF',
    isAzadi: false,
    badge: '🌙 EID-UL-FITR GRAND SHOPPING MELA',
    badgeUrdu: '🌙 عید الفطر گرینڈ شاپنگ میلہ • چاند رات اسپیشل ڈیلز',
    title: '🌙 Eid-ul-Fitr Grand Shopping Mela',
    titleUrdu: '🌙 عید الفطر شاندار شاپنگ میلہ',
    desc: 'Celebrate Eid with brand new apparel, festive cosmetics, sweets and gifts.',
    descUrdu: 'عید کی خوشیاں منائیں نئے لباس، فیشن، میک اپ، اور چکوال کی مشہور ریوڑی کے خوبصورت تحائف کے ساتھ۔'
  },
  {
    id: 'eidadha',
    name: 'Eid-ul-Adha Big Savings',
    isLunar: true,
    annualDates: { 2026: '2026-05-27', 2027: '2027-05-16', 2028: '2028-05-05' },
    durationDays: 3,
    voucher: 'BARIEID',
    discountVal: '18% OFF',
    isAzadi: false,
    badge: '🐑 EID-UL-ADHA BARI EID SAVINGS',
    badgeUrdu: '🐑 عید الاضحیٰ بڑی عید بچت میلہ • 3 دن کی خصوصی چھوٹ',
    title: '🐑 Eid-ul-Adha Bari Eid Big Savings',
    titleUrdu: '🐑 عید الاضحیٰ بڑی عید خصوصی بچت',
    desc: 'Bari Eid mega discounts on hardware, celebration treats and essentials.',
    descUrdu: 'بڑی عید کی خریداری پر خاص رعایت! بی بی کیو اور ہوم ہارڈویئر کے سامان پر بڑی بچت۔'
  },
  {
    id: 'newyear',
    name: 'New Year Sale',
    month: 1,
    day: 1,
    durationDays: 3,
    voucher: 'NEWYEAR',
    discountVal: '10% OFF',
    isAzadi: false,
    badge: '🎆 NEW YEAR SALE • FRESH START SAVINGS',
    badgeUrdu: '🎆 نیا سال سیل • نئے سال کی خصوصی بچت',
    title: '🎆 New Year Sale',
    titleUrdu: '🎆 نیا سال سیل',
    desc: 'Start the year with fresh savings across the store.',
    descUrdu: 'نئے سال کا آغاز پورے اسٹور پر شاندار بچت کے ساتھ کریں۔'
  },
  {
    id: 'pakday',
    name: 'Pakistan Day Sale',
    month: 3,
    day: 23,
    durationDays: 3,
    voucher: 'PAKDAY23',
    discountVal: '10% OFF',
    isAzadi: true,
    badge: '🇵🇰 PAKISTAN DAY SALE • 23 MARCH',
    badgeUrdu: '🇵🇰 یوم پاکستان سیل • 23 مارچ',
    title: '🇵🇰 Pakistan Day Sale',
    titleUrdu: '🇵🇰 یوم پاکستان سیل',
    desc: 'Celebrate 23 March with special prices from local shops.',
    descUrdu: '23 مارچ کے موقع پر مقامی دکانوں سے خصوصی قیمتیں۔'
  },
  {
    id: 'ramadan',
    name: 'Ramadan Kareem Sale',
    annualDates: { 2026: '2026-02-18', 2027: '2027-02-08', 2028: '2028-01-28' },
    durationDays: 7,
    voucher: 'RAMADAN',
    discountVal: '12% OFF',
    isAzadi: false,
    badge: '🌙 RAMADAN KAREEM SALE • WEEK OF SAVINGS',
    badgeUrdu: '🌙 رمضان کریم سیل • بچت کا ہفتہ',
    title: '🌙 Ramadan Kareem Sale',
    titleUrdu: '🌙 رمضان کریم سیل',
    desc: 'Groceries, home essentials and gifts for the blessed month.',
    descUrdu: 'مبارک مہینے کے لیے گروسری، گھریلو سامان اور تحائف۔'
  },
  {
    id: 'blackfriday',
    name: 'Black Friday Sale',
    annualDates: { 2026: '2026-11-27', 2027: '2027-11-26', 2028: '2028-11-24' },
    durationDays: 3,
    voucher: 'BLACKFRIDAY',
    discountVal: '25% OFF',
    isAzadi: false,
    badge: '🖤 BLACK FRIDAY • BIGGEST DEALS OF THE YEAR',
    badgeUrdu: '🖤 بلیک فرائیڈے • سال کی سب سے بڑی ڈیلز',
    title: '🖤 Black Friday Sale',
    titleUrdu: '🖤 بلیک فرائیڈے سیل',
    desc: 'Deep discounts on top categories for three days only.',
    descUrdu: 'منتخب کیٹیگریز پر تین دن کی بھاری رعایت۔'
  }
];

function getSaleStatus(now = new Date(), forceSimulation = false) {
  if (forceSimulation) {
    const c = CAMPAIGNS[4]; // 12.12
    const start = new Date(now.getTime() - 12 * 3600 * 1000);
    const end = new Date(now.getTime() + (2.5 * 24 * 3600 * 1000));
    return {
      hasActiveSale: true,
      hasPreSale: false,
      status: 'active',
      campaign: c,
      start,
      end,
      preStart: new Date(start.getTime() - 3 * 24 * 60 * 60 * 1000)
    };
  }

  const year = now.getFullYear();

  for (const y of [year, year + 1]) for (const c of CAMPAIGNS) {
    const { start, end, preStart } = getCampaignWindow(c, y);

    // 1. Active right now?
    if (now >= start && now <= end) {
      return {
        hasActiveSale: true,
        hasPreSale: false,
        status: 'active',
        campaign: c,
        start,
        end,
        preStart
      };
    }

    // 2. In 3-day pre-sale countdown?
    if (now >= preStart && now < start) {
      return {
        hasActiveSale: false,
        hasPreSale: true,
        status: 'pre_sale',
        campaign: c,
        start,
        end,
        preStart
      };
    }
  }

  // 3. Next upcoming sale
  let nextUpcoming = null;
  for (const y of [year, year + 1]) {
    for (const c of CAMPAIGNS) {
      const { start } = getCampaignWindow(c, y);
      if (start > now && (!nextUpcoming || start < nextUpcoming.start)) {
        const { end, preStart } = getCampaignWindow(c, y);
        nextUpcoming = { campaign: c, start, end, preStart };
      }
    }
  }

  return {
    hasActiveSale: false,
    hasPreSale: false,
    status: 'idle',
    campaign: nextUpcoming ? nextUpcoming.campaign : CAMPAIGNS[4],
    start: nextUpcoming ? nextUpcoming.start : new Date(`${year}-12-12T00:00:00`),
    end: nextUpcoming ? nextUpcoming.end : new Date(`${year}-12-14T23:59:59`),
    preStart: nextUpcoming ? nextUpcoming.preStart : new Date(`${year}-12-09T00:00:00`)
  };
}

/** Start/end/pre-start of a fixed-calendar campaign for a given year */
function getCampaignWindow(c, year) {
  let dStr;
  if (c.annualDates) {
    // Moving dates (Eid, Ramadan, Black Friday): use the listed year, else reuse the nearest listed month/day
    dStr = c.annualDates[year];
    if (!dStr) {
      const first = Object.values(c.annualDates)[0];
      dStr = `${year}${String(first).slice(4)}`;
    }
  } else {
    const mm = String(c.month).padStart(2, '0');
    const dd = String(c.day).padStart(2, '0');
    dStr = `${year}-${mm}-${dd}`;
  }
  const start = new Date(`${dStr}T00:00:00`);
  const end = new Date(start.getTime() + (c.durationDays || 3) * 24 * 60 * 60 * 1000 - 1000);
  const preStart = new Date(start.getTime() - 3 * 24 * 60 * 60 * 1000);
  return { start, end, preStart };
}

module.exports = {
  CAMPAIGNS,
  getSaleStatus,
  getCampaignWindow
};
