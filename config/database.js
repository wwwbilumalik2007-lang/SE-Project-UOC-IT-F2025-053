/**
 * Database Connection Pool Configuration
 * Uses mysql2/promise for async/await, parameterized queries & transactions
 */

require('dotenv').config();
const mysql = require('mysql2/promise');

const pool = mysql.createPool({
  host: process.env.DB_HOST || '127.0.0.1',
  port: parseInt(process.env.DB_PORT || '3307', 10),
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'uoc_marketplace',
  waitForConnections: true,
  connectionLimit: parseInt(process.env.DB_CONNECTION_LIMIT || '10', 10),
  queueLimit: 0,
  charset: 'utf8mb4',
  dateStrings: true
});

/**
 * Execute parameterized query with connection pool
 * @param {string} sql 
 * @param {Array} params 
 */
async function query(sql, params = []) {
  const [results] = await pool.execute(sql, params);
  return results;
}

/**
 * Acquire a connection from the pool for manual transaction control
 */
async function getConnection() {
  return await pool.getConnection();
}

/**
 * Helper to run operations inside an atomic transaction
 * Automatically commits on success and rolls back on error
 * @param {Function} callback (connection) => Promise
 */
async function transaction(callback) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const result = await callback(connection);
    await connection.commit();
    return result;
  } catch (err) {
    await connection.rollback();
    throw err;
  } finally {
    connection.release();
  }
}

module.exports = {
  pool,
  query,
  getConnection,
  transaction
};
