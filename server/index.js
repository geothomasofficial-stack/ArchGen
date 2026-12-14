import bcrypt from 'bcryptjs';
import app from './app.js';
import pool from './config/db.js';

const PORT = Number(process.env.PORT) || 5000;

export async function ensureDefaultAdmin() {
  const existing = await pool.query('SELECT id FROM users WHERE email = $1 LIMIT 1', [
    'admin@archgen.com',
  ]);
  if (existing.rows.length > 0) {
    return;
  }

  const passwordHash = await bcrypt.hash('admin123', 10);
  await pool.query(
    `INSERT INTO users (full_name, email, password_hash, role, is_verified)
     VALUES ($1, $2, $3, 'admin', TRUE)
     ON CONFLICT (email) DO NOTHING`,
    ['System Admin', 'admin@archgen.com', passwordHash],
  );
  console.log('Seeded default admin account (admin@archgen.com).');
}

async function startServer() {
  try {
    await ensureDefaultAdmin();
  } catch (err) {
    console.warn('Startup admin seed check skipped/failed:', err?.message || err);
  }

  app.listen(PORT, () => {
    console.log(`ArchGen 3D server listening on http://localhost:${PORT}`);
  });
}

startServer();
