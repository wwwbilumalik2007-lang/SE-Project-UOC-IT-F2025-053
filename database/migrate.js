/**
 * Database Migration & Seed Runner for Node.js
 * Executes schema, phase 2 alterations, and seed data using mysql2
 */

require('dotenv').config();
const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');

async function runMigration() {
  console.log('--- Starting Database Migration & Seed ---');
  
  const host = process.env.DB_HOST || '127.0.0.1';
  const port = parseInt(process.env.DB_PORT || '3307', 10);
  const user = process.env.DB_USER || 'root';
  const password = process.env.DB_PASSWORD || '';
  const database = process.env.DB_NAME || 'uoc_marketplace';

  // 1. Connect without database first
  console.log(`Connecting to MySQL on ${host}:${port}...`);
  const rootConn = await mysql.createConnection({
    host,
    port,
    user,
    password,
    multipleStatements: true
  });

  await rootConn.query(`CREATE DATABASE IF NOT EXISTS \`${database}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;`);
  console.log(`✓ Database \`${database}\` verified.`);
  await rootConn.end();

  // 2. Connect to the target database
  const conn = await mysql.createConnection({
    host,
    port,
    user,
    password,
    database,
    multipleStatements: true
  });

  try {
    // 3. Execute master schema.sql
    const schemaPath = path.join(__dirname, 'schema.sql');
    if (fs.existsSync(schemaPath)) {
      console.log('Executing schema.sql...');
      const schemaSql = fs.readFileSync(schemaPath, 'utf8');
      await conn.query(schemaSql);
      console.log('✓ Master schema applied successfully.');
    }

    // 4. Execute phase2_migration.sql if altering existing tables
    const migPath = path.join(__dirname, 'phase2_migration.sql');
    if (fs.existsSync(migPath)) {
      try {
        const migSql = fs.readFileSync(migPath, 'utf8');
        await conn.query(migSql);
        console.log('✓ Phase 2 migrations applied.');
      } catch (migErr) {
        if (!migErr.message.includes('Duplicate column')) {
          console.log('Phase 2 migration notice:', migErr.message);
        }
      }
    }

    // 4b. Execute phase3_migration.sql if altering existing tables
    const mig3Path = path.join(__dirname, 'phase3_migration.sql');
    if (fs.existsSync(mig3Path)) {
      try {
        const mig3Sql = fs.readFileSync(mig3Path, 'utf8');
        await conn.query(mig3Sql);
        console.log('✓ Phase 3 migrations applied.');
      } catch (mig3Err) {
        if (!mig3Err.message.includes('Duplicate column')) {
          console.log('Phase 3 migration notice:', mig3Err.message);
        }
      }
    }

    // 4c. Execute phase4_migration.sql (ratings & reviews upgrade)
    const mig4Path = path.join(__dirname, 'phase4_migration.sql');
    if (fs.existsSync(mig4Path)) {
      try {
        await conn.query(fs.readFileSync(mig4Path, 'utf8'));
        console.log('✓ Phase 4 migrations applied.');
      } catch (mig4Err) {
        if (!mig4Err.message.includes('Duplicate column')) {
          console.log('Phase 4 migration notice:', mig4Err.message);
        }
      }
    }

    // 5. Execute seed.sql
    const seedPath = path.join(__dirname, 'seed.sql');
    if (fs.existsSync(seedPath)) {
      console.log('Executing seed.sql...');
      const seedSql = fs.readFileSync(seedPath, 'utf8');
      await conn.query(seedSql);
      console.log('✓ Seed data populated successfully.');
    }

    console.log('--- Database Setup Completed Successfully! ---');
  } catch (err) {
    console.error('Migration failed:', err.message);
    process.exit(1);
  } finally {
    await conn.end();
  }
}

if (require.main === module) {
  runMigration();
}

module.exports = { runMigration };
