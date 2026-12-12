import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pool from './db.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

async function initDb() {
  const schemaPath = path.resolve(__dirname, '../schema.sql');
  const sql = await fs.readFile(schemaPath, 'utf8');
  await pool.query(sql);
  console.log('Database schema applied and default admin seeded.');
}

initDb()
  .catch((err) => {
    console.error('Failed to initialize database:', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
  });
