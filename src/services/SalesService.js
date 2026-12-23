/**
 * Sales Service: admin-controlled sales (Daraz-style)
 *
 * - The fixed calendar sales (8.8, 14 Aug, 9.9, 11.11, 12.12, Eids) still run on their dates,
 *   but the admin can switch each one off, change its discount % and remove it per category.
 * - Admin can also create custom campaigns with their own dates, discount and categories.
 * - Only the admin changes sales. Sellers can no longer set sale prices.
 *
 * products.sale_price is the single "price during a sale" column that the catalog, cart and
 * checkout already read. sync() writes it from the active campaigns (and clears it when no
 * campaign is live), so the rest of the app needs no changes.
 */

const { query } = require('../../config/database');
const { CAMPAIGNS, getCampaignWindow, getSaleStatus } = require('../utils/salesCalendar');

const DAY = 24 * 60 * 60 * 1000;
let initDone = false;
let syncing = false;

function clampPercent(v, fallback = 10) {
  const n = parseFloat(v);
  if (!isFinite(n)) return fallback;
  return Math.min(90, Math.max(1, Math.round(n * 100) / 100));
}

function percentFromLabel(label) {
  const m = /(\d+(?:\.\d+)?)/.exec(label || '');
  return m ? clampPercent(m[1], 10) : 10;
}

function pad2(n) { return String(n).padStart(2, '0'); }
/** JS Date -> 'YYYY-MM-DD HH:MM:SS' (server local time, same as the admin's datetime-local inputs) */
function sqlDate(d) {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`;
}
/** JS Date -> 'YYYY-MM-DDTHH:MM' for <input type=datetime-local> */
function inputDate(d) { return sqlDate(d).slice(0, 16).replace(' ', 'T'); }
function sameMinute(a, b) { return Math.floor(a.getTime() / 60000) === Math.floor(b.getTime() / 60000); }

function toDate(v) {
  if (!v) return null;
  if (v instanceof Date) return v;
  return new Date(String(v).replace(' ', 'T'));
}

class SalesService {
  /** Create tables, seed the fixed calendar sales, then sync prices. Safe to call many times. */
  static async init() {
    if (initDone) return;
    await query(`CREATE TABLE IF NOT EXISTS sale_campaigns (
      campaign_key VARCHAR(40) NOT NULL PRIMARY KEY,
      name VARCHAR(150) NOT NULL,
      kind VARCHAR(10) NOT NULL DEFAULT 'calendar',
      start_time DATETIME NULL,
      end_time DATETIME NULL,
      is_enabled TINYINT(1) NOT NULL DEFAULT 1,
      default_percent DECIMAL(5,2) NOT NULL DEFAULT 10.00,
      voucher_code VARCHAR(40) NULL,
      banner_text VARCHAR(200) NULL,
      created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB`);
    await query(`CREATE TABLE IF NOT EXISTS sale_category_rules (
      campaign_key VARCHAR(40) NOT NULL,
      category_id INT UNSIGNED NOT NULL,
      discount_percent DECIMAL(5,2) NULL,
      is_enabled TINYINT(1) NOT NULL DEFAULT 1,
      PRIMARY KEY (campaign_key, category_id)
    ) ENGINE=InnoDB`);
    // Admin can remove fixed sales from the list; they are hidden (not erased) so they can be restored
    const col = await query(
      `SELECT COUNT(*) AS n FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'sale_campaigns' AND COLUMN_NAME = 'is_hidden'`
    );
    if (!Number(col[0].n)) {
      await query('ALTER TABLE sale_campaigns ADD COLUMN is_hidden TINYINT(1) NOT NULL DEFAULT 0');
    }
    for (const c of CAMPAIGNS) {
      await query(
        `INSERT IGNORE INTO sale_campaigns (campaign_key, name, kind, is_enabled, default_percent, voucher_code)
         VALUES (?, ?, 'calendar', 1, ?, ?)`,
        [c.id, c.name, percentFromLabel(c.discountVal), c.voucher || null]
      );
    }
    initDone = true;
    await SalesService.sync();
  }

  // ---------------------------------------------------------------- reading

  /** Every campaign (calendar + custom) with its window, state and category rules */
  static async getCampaigns(now = new Date()) {
    await SalesService.init();
    const [rows, rules, categories] = await Promise.all([
      query('SELECT * FROM sale_campaigns WHERE is_hidden = 0 ORDER BY kind ASC, created_at ASC'),
      query('SELECT * FROM sale_category_rules'),
      query('SELECT id, name FROM categories WHERE is_active = 1 ORDER BY name ASC')
    ]);
    const out = [];
    for (const r of rows) {
      let win, base = null, overridden = false;
      if (r.kind === 'calendar') {
        base = CAMPAIGNS.find(c => c.id === r.campaign_key);
        if (!base) continue;
        const y = now.getFullYear();
        const thisYear = getCampaignWindow(base, y);
        win = thisYear;
        if (win.end < now) win = getCampaignWindow(base, y + 1);
        // Admin changed the dates for this run of the sale. It stays in force while it is running or still
        // belongs to this year's occurrence (so "End now" really ends it), then the sale repeats on its normal date.
        const os = toDate(r.start_time), oe = toDate(r.end_time);
        if (os && oe && !isNaN(os) && !isNaN(oe) && (oe >= now || Math.abs(os - thisYear.start) <= 30 * DAY)) {
          win = { start: os, end: oe, preStart: new Date(os.getTime() - 3 * DAY) };
          overridden = true;
        }
      } else {
        const start = toDate(r.start_time), end = toDate(r.end_time);
        if (!start || !end) continue;
        win = { start, end, preStart: new Date(start.getTime() - 3 * DAY) };
      }
      const myRules = rules.filter(x => x.campaign_key === r.campaign_key);
      const defaultPercent = parseFloat(r.default_percent);
      const cats = categories.map(cat => {
        const rule = myRules.find(x => Number(x.category_id) === Number(cat.id));
        const included = r.kind === 'calendar' ? !(rule && !rule.is_enabled) : Boolean(rule && rule.is_enabled);
        const custom = rule && rule.discount_percent !== null && rule.discount_percent !== undefined && rule.discount_percent !== '';
        return {
          id: cat.id,
          name: cat.name,
          included,
          custom_percent: custom ? parseFloat(rule.discount_percent) : null,
          percent: custom ? parseFloat(rule.discount_percent) : defaultPercent
        };
      });
      const enabled = Boolean(r.is_enabled);
      const includedCount = cats.filter(c => c.included).length;
      let state = 'off';
      if (enabled && includedCount > 0) {
        if (now >= win.start && now <= win.end) state = 'live';
        else if (now >= win.preStart && now < win.start) state = 'pre_sale';
        else if (now < win.start) state = 'upcoming';
        else state = 'ended';
      } else if (enabled && now > win.end) {
        state = 'ended';
      }
      out.push({
        key: r.campaign_key,
        kind: r.kind,
        name: r.name,
        is_enabled: enabled,
        default_percent: defaultPercent,
        voucher_code: r.voucher_code,
        banner_text: r.banner_text,
        dates_changed: overridden,
        start: win.start,
        end: win.end,
        preStart: win.preStart,
        state,
        categories: cats,
        included_count: includedCount,
        base
      });
    }
    return out;
  }

  /** Live discount per category: Map(categoryId -> { percent, key }) (highest discount wins) */
  static computePercents(campaigns, now = new Date()) {
    const map = new Map();
    for (const c of campaigns) {
      if (!c.is_enabled || now < c.start || now > c.end) continue;
      for (const cat of c.categories) {
        if (!cat.included) continue;
        const cur = map.get(Number(cat.id));
        if (!cur || cat.percent > cur.percent) map.set(Number(cat.id), { percent: cat.percent, key: c.key });
      }
    }
    return map;
  }

  /**
   * Same shape the storefront already uses (hasActiveSale, hasPreSale, status, campaign, start, end, preStart)
   * but driven by the admin's settings.
   */
  static async getSaleInfo(now = new Date(), simulate = false) {
    if (simulate) return getSaleStatus(now, true);
    let campaigns;
    try { campaigns = await SalesService.getCampaigns(now); }
    catch (err) { console.error('Sales info fallback:', err.message); return getSaleStatus(now, false); }

    const usable = campaigns.filter(c => c.is_enabled && c.included_count > 0 && c.end >= now);
    const shape = (c, status) => ({
      hasActiveSale: status === 'active',
      hasPreSale: status === 'pre_sale',
      status,
      campaign: SalesService.toStorefrontCampaign(c),
      start: c.start,
      end: c.end,
      preStart: c.preStart
    });

    const live = usable.filter(c => now >= c.start).sort((a, b) => a.end - b.end)[0];
    if (live) return shape(live, 'active');
    const pre = usable.filter(c => now >= c.preStart && now < c.start).sort((a, b) => a.start - b.start)[0];
    if (pre) return shape(pre, 'pre_sale');
    const next = usable.filter(c => c.start > now).sort((a, b) => a.start - b.start)[0];
    if (next) return shape(next, 'idle');
    const fallback = campaigns.find(c => c.key === '1212') || campaigns[0];
    return fallback ? shape(fallback, 'idle') : getSaleStatus(now, false);
  }

  static toStorefrontCampaign(c) {
    const pct = `${Math.round(c.default_percent)}% OFF`;
    if (c.base) {
      const own = c.banner_text ? { badge: c.banner_text, badgeUrdu: c.banner_text, title: c.banner_text, titleUrdu: c.banner_text } : {};
      return { ...c.base, ...own, name: c.name, voucher: c.voucher_code || '', discountVal: pct };
    }
    const text = c.banner_text || `🔥 ${c.name}`;
    return {
      id: c.key, name: c.name, voucher: c.voucher_code || '', discountVal: pct, isAzadi: false,
      badge: text, badgeUrdu: text, title: c.name, titleUrdu: c.name,
      desc: `${c.name}: up to ${Math.round(Math.max(c.default_percent, ...c.categories.filter(x => x.included).map(x => x.percent)))}% off selected categories.`,
      descUrdu: `${c.name}`
    };
  }

  // ---------------------------------------------------------------- applying prices

  /** Write products.sale_price from whatever is live right now (and clear it when nothing is). */
  static async sync(now = new Date()) {
    if (syncing) return null;
    syncing = true;
    try {
      if (!initDone) { await SalesService.init(); return null; }
      const campaigns = await SalesService.getCampaigns(now);
      const percents = SalesService.computePercents(campaigns, now);
      const ids = [...percents.keys()];
      if (ids.length) {
        await query(`UPDATE products SET sale_price = NULL WHERE sale_price IS NOT NULL AND category_id NOT IN (${ids.map(() => '?').join(',')})`, ids);
      } else {
        await query('UPDATE products SET sale_price = NULL WHERE sale_price IS NOT NULL');
      }
      for (const [catId, { percent }] of percents) {
        await query(
          `UPDATE products SET sale_price = ROUND(price * (1 - ? / 100), 2)
           WHERE category_id = ? AND price > 0 AND ROUND(price * (1 - ? / 100), 2) < price`,
          [percent, catId, percent]
        );
      }
      return { categories: ids.length };
    } finally {
      syncing = false;
    }
  }

  static startScheduler(intervalMs = 60000) {
    SalesService.init().catch(err => console.error('Sales init error:', err.message));
    const t = setInterval(() => SalesService.sync().catch(err => console.error('Sales sync error:', err.message)), intervalMs);
    if (t.unref) t.unref();
  }

  // ---------------------------------------------------------------- admin changes

  static async saveCampaign(key, body) {
    await SalesService.init();
    const rows = await query('SELECT * FROM sale_campaigns WHERE campaign_key = ?', [key]);
    if (!rows.length) throw new Error('Campaign not found.');
    const c = rows[0];
    const defaultPercent = clampPercent(body.default_percent, parseFloat(c.default_percent));
    const voucher = (body.voucher_code || '').trim().toUpperCase().slice(0, 40) || null;
    const enabled = body.is_enabled ? 1 : 0;

    if (c.kind === 'custom') {
      const name = (body.name || '').trim();
      if (!name) throw new Error('Campaign name is required.');
      const start = toDate(body.start_time), end = toDate(body.end_time);
      if (!start || !end || isNaN(start) || isNaN(end)) throw new Error('Start and end date/time are required.');
      if (end <= start) throw new Error('End must be after the start.');
      await query(
        `UPDATE sale_campaigns SET name=?, start_time=?, end_time=?, default_percent=?, voucher_code=?, banner_text=?, is_enabled=? WHERE campaign_key=?`,
        [name.slice(0, 150), body.start_time.replace('T', ' '), body.end_time.replace('T', ' '), defaultPercent, voucher, (body.banner_text || '').trim().slice(0, 200) || null, enabled, key]
      );
    } else {
      // Fixed calendar sale: name, banner, discount, voucher and (for this run) the dates are all editable
      const name = (body.name || '').trim() || c.name;
      await query(
        'UPDATE sale_campaigns SET name=?, banner_text=?, default_percent=?, voucher_code=?, is_enabled=? WHERE campaign_key=?',
        [name.slice(0, 150), (body.banner_text || '').trim().slice(0, 200) || null, defaultPercent, voucher, enabled, key]
      );
      if (body.start_time && body.end_time) {
        const ns = toDate(body.start_time), ne = toDate(body.end_time);
        if (!ns || !ne || isNaN(ns) || isNaN(ne)) throw new Error('Start and end date/time are not valid.');
        if (ne <= ns) throw new Error('End must be after the start.');
        const current = (await SalesService.getCampaigns(new Date())).find(x => x.key === key);
        if (current && !(sameMinute(ns, current.start) && sameMinute(ne, current.end))) {
          await query('UPDATE sale_campaigns SET start_time=?, end_time=? WHERE campaign_key=?', [sqlDate(ns), sqlDate(ne), key]);
        }
      }
    }

    // Category rows: inc_<id> checkbox and pct_<id> (blank = campaign default)
    const cats = await query('SELECT id FROM categories');
    for (const cat of cats) {
      const included = body[`inc_${cat.id}`] ? 1 : 0;
      const pctRaw = body[`pct_${cat.id}`];
      const pct = pctRaw === undefined || pctRaw === '' ? null : clampPercent(pctRaw, defaultPercent);
      await SalesService.setRule(key, cat.id, c.kind, included, pct);
    }
    await SalesService.sync();
  }

  static async setRule(key, categoryId, kind, included, pct = null) {
    if (kind === 'custom' && !included) {
      await query('DELETE FROM sale_category_rules WHERE campaign_key=? AND category_id=?', [key, categoryId]);
      return;
    }
    await query(
      `INSERT INTO sale_category_rules (campaign_key, category_id, discount_percent, is_enabled) VALUES (?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE discount_percent = VALUES(discount_percent), is_enabled = VALUES(is_enabled)`,
      [key, categoryId, pct, included ? 1 : 0]
    );
  }

  /** Remove (or add back) one category from a campaign */
  static async setCategory(key, categoryId, included) {
    await SalesService.init();
    const rows = await query('SELECT kind FROM sale_campaigns WHERE campaign_key = ?', [key]);
    if (!rows.length) throw new Error('Campaign not found.');
    const existing = await query('SELECT discount_percent FROM sale_category_rules WHERE campaign_key=? AND category_id=?', [key, categoryId]);
    await SalesService.setRule(key, categoryId, rows[0].kind, included, existing.length ? existing[0].discount_percent : null);
    await SalesService.sync();
  }

  static async setAllCategories(key, included) {
    await SalesService.init();
    const rows = await query('SELECT kind FROM sale_campaigns WHERE campaign_key = ?', [key]);
    if (!rows.length) throw new Error('Campaign not found.');
    const cats = await query('SELECT id FROM categories');
    for (const cat of cats) {
      const existing = await query('SELECT discount_percent FROM sale_category_rules WHERE campaign_key=? AND category_id=?', [key, cat.id]);
      await SalesService.setRule(key, cat.id, rows[0].kind, included, existing.length ? existing[0].discount_percent : null);
    }
    await SalesService.sync();
  }

  static async toggleCampaign(key) {
    await SalesService.init();
    await query('UPDATE sale_campaigns SET is_enabled = 1 - is_enabled WHERE campaign_key = ?', [key]);
    await SalesService.sync();
  }

  static async createCampaign(body) {
    await SalesService.init();
    const name = (body.name || '').trim();
    if (!name) throw new Error('Campaign name is required.');
    const start = toDate(body.start_time), end = toDate(body.end_time);
    if (!start || !end || isNaN(start) || isNaN(end)) throw new Error('Start and end date/time are required.');
    if (end <= start) throw new Error('End must be after the start.');
    const key = 'custom-' + Date.now().toString(36);
    await query(
      `INSERT INTO sale_campaigns (campaign_key, name, kind, start_time, end_time, is_enabled, default_percent, voucher_code, banner_text)
       VALUES (?, ?, 'custom', ?, ?, 1, ?, ?, ?)`,
      [key, name.slice(0, 150), body.start_time.replace('T', ' '), body.end_time.replace('T', ' '), clampPercent(body.default_percent, 10),
       (body.voucher_code || '').trim().toUpperCase().slice(0, 40) || null, (body.banner_text || '').trim().slice(0, 200) || null]
    );
    await SalesService.setAllCategories(key, true);
    return key;
  }

  static async deleteCampaign(key) {
    await SalesService.init();
    const rows = await query('SELECT kind FROM sale_campaigns WHERE campaign_key = ?', [key]);
    if (!rows.length) throw new Error('Campaign not found.');
    if (rows[0].kind !== 'custom') {
      // Fixed sale: take it off the list (and off the storefront). Admin can bring it back with "Restore removed sales".
      await query('UPDATE sale_campaigns SET is_hidden = 1, is_enabled = 0 WHERE campaign_key = ?', [key]);
    } else {
      await query('DELETE FROM sale_category_rules WHERE campaign_key = ?', [key]);
      await query('DELETE FROM sale_campaigns WHERE campaign_key = ?', [key]);
    }
    await SalesService.sync();
  }

  static async countHidden() {
    await SalesService.init();
    const rows = await query('SELECT COUNT(*) AS n FROM sale_campaigns WHERE is_hidden = 1');
    return Number(rows[0].n) || 0;
  }

  /** Bring back every fixed sale the admin removed (switched ON again, default dates) */
  static async restoreHidden() {
    await SalesService.init();
    await query('UPDATE sale_campaigns SET is_hidden = 0, is_enabled = 1 WHERE is_hidden = 1');
    await SalesService.sync();
  }

  static async _find(key) {
    const all = await SalesService.getCampaigns(new Date());
    const c = all.find(x => x.key === key);
    if (!c) throw new Error('Campaign not found.');
    return c;
  }

  /** Start the sale right now and keep its normal length */
  static async startNow(key) {
    const c = await SalesService._find(key);
    const now = new Date();
    const length = Math.max(60 * 1000, c.end - c.start);
    await query('UPDATE sale_campaigns SET start_time=?, end_time=?, is_enabled=1 WHERE campaign_key=?',
      [sqlDate(now), sqlDate(new Date(now.getTime() + length)), key]);
    await SalesService.sync();
  }

  /** Stop a live sale right now (prices go back to normal) */
  static async endNow(key) {
    const c = await SalesService._find(key);
    const now = new Date();
    if (!(now >= c.start && now <= c.end)) throw new Error('This sale is not live right now.');
    await query('UPDATE sale_campaigns SET start_time=?, end_time=? WHERE campaign_key=?', [sqlDate(c.start), sqlDate(now), key]);
    await SalesService.sync();
  }

  /** Fixed sale: back to its original name, banner, discount, voucher, dates and categories */
  static async resetToDefault(key) {
    await SalesService.init();
    const rows = await query('SELECT kind FROM sale_campaigns WHERE campaign_key = ?', [key]);
    if (!rows.length) throw new Error('Campaign not found.');
    const base = CAMPAIGNS.find(x => x.id === key);
    if (rows[0].kind !== 'calendar' || !base) throw new Error('Only fixed calendar sales have default settings.');
    await query(
      `UPDATE sale_campaigns SET name=?, banner_text=NULL, default_percent=?, voucher_code=?, start_time=NULL, end_time=NULL, is_enabled=1, is_hidden=0 WHERE campaign_key=?`,
      [base.name, percentFromLabel(base.discountVal), base.voucher || null, key]
    );
    await query('DELETE FROM sale_category_rules WHERE campaign_key = ?', [key]);
    await SalesService.sync();
  }

  /** Copy any sale (with its categories and per-category %) into a new custom sale starting tomorrow */
  static async duplicateCampaign(key) {
    const c = await SalesService._find(key);
    const length = Math.max(60 * 60 * 1000, c.end - c.start);
    const start = new Date(); start.setDate(start.getDate() + 1); start.setHours(0, 0, 0, 0);
    const newKey = await SalesService.createCampaign({
      name: `Copy of ${c.name}`.slice(0, 150),
      default_percent: c.default_percent,
      start_time: inputDate(start),
      end_time: inputDate(new Date(start.getTime() + length)),
      voucher_code: '',
      banner_text: c.banner_text || ''
    });
    for (const cat of c.categories) {
      await SalesService.setRule(newKey, cat.id, 'custom', cat.included, cat.custom_percent);
    }
    await SalesService.sync();
    return newKey;
  }
}

module.exports = SalesService;
