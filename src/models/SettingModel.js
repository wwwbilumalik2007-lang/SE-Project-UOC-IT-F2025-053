/**
 * System Settings Model
 * Dynamic platform configuration (FR-42, FR-73, BR-12, BR-21)
 */

const { query } = require('../../config/database');

class SettingModel {
  static async get(key, defaultValue = null) {
    const rows = await query('SELECT setting_value FROM system_settings WHERE setting_key = ?', [key]);
    if (!rows.length) return defaultValue;
    return rows[0].setting_value;
  }

  static async getAll() {
    return await query('SELECT * FROM system_settings ORDER BY setting_key ASC');
  }

  static async set(key, value, description = null) {
    const existing = await query('SELECT id FROM system_settings WHERE setting_key = ?', [key]);
    if (existing.length) {
      return await query(
        'UPDATE system_settings SET setting_value = ?, description = COALESCE(?, description) WHERE setting_key = ?',
        [String(value), description, key]
      );
    } else {
      return await query(
        'INSERT INTO system_settings (setting_key, setting_value, description) VALUES (?, ?, ?)',
        [key, String(value), description]
      );
    }
  }

  static async getBaseDeliveryFee() {
    const val = await this.get('base_delivery_fee', '150.00');
    return parseFloat(val);
  }

  static async getCodLimit() {
    const val = await this.get('cod_order_limit', '25000.00');
    return parseFloat(val);
  }
}

module.exports = SettingModel;
