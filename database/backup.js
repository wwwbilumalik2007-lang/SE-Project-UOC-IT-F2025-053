/**
 * Automated Database Backup Utility (NFR-12)
 * Creates timestamped SQL dumps or JSON table exports of the marketplace database
 */

require('dotenv').config();
const fs = require('fs');
const path = require('path');
const { pool } = require('../config/database');

async function performBackup() {
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const backupDir = path.join(__dirname, 'backups');
  if (!fs.existsSync(backupDir)) {
    fs.mkdirSync(backupDir, { recursive: true });
  }

  const backupFilePath = path.join(backupDir, `backup-${timestamp}.json`);
  console.log(`Starting automated backup at ${new Date().toISOString()}...`);

  const tables = [
    'system_settings', 'users', 'password_resets', 'shops', 'categories',
    'products', 'customer_addresses', 'carts', 'cart_items',
    'orders', 'order_items', 'order_status_history',
    'return_requests', 'reviews', 'audit_logs', 'notifications'
  ];

  const dump = {};
  for (const table of tables) {
    try {
      const [rows] = await pool.query(`SELECT * FROM \`${table}\``);
      dump[table] = rows;
    } catch (err) {
      console.warn(`Warning backing up table ${table}:`, err.message);
    }
  }

  fs.writeFileSync(backupFilePath, JSON.stringify(dump, null, 2), 'utf8');
  console.log(`✓ Backup successfully created: ${backupFilePath}`);
  return backupFilePath;
}

if (require.main === module) {
  performBackup().then(() => process.exit(0)).catch(err => {
    console.error('Backup error:', err);
    process.exit(1);
  });
}

module.exports = { performBackup };
