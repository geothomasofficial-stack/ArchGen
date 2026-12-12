import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { mockUsers, mockPool } = vi.hoisted(() => {
  const users = [];
  let nextId = 1;

  const pool = {
    query: vi.fn(async (sql, params = []) => {
      const normalized = sql.replace(/\s+/g, ' ').trim();

      if (normalized.startsWith('INSERT INTO users')) {
        const [full_name, email, password_hash, role, is_verified] = params;
        if (users.some((u) => u.email === email)) {
          const err = new Error('duplicate key value violates unique constraint');
          err.code = '23505';
          throw err;
        }
        const row = {
          id: nextId++,
          full_name,
          email,
          password_hash,
          role,
          is_verified,
          created_at: new Date().toISOString(),
        };
        users.push(row);
        return {
          rows: [
            {
              id: row.id,
              full_name: row.full_name,
              email: row.email,
              role: row.role,
              is_verified: row.is_verified,
              created_at: row.created_at,
            },
          ],
        };
      }

      if (normalized.includes('FROM users WHERE email = $1')) {
        const [email] = params;
        const found = users.find((u) => u.email === email);
        return { rows: found ? [found] : [] };
      }

      if (normalized.includes('FROM users WHERE id = $1')) {
        const [id] = params;
        const found = users.find((u) => u.id === id);
        return {
          rows: found
            ? [
                {
                  id: found.id,
                  full_name: found.full_name,
                  email: found.email,
                  role: found.role,
                  is_verified: found.is_verified,
                  created_at: found.created_at,
                },
              ]
            : [],
        };
      }

      return { rows: [] };
    }),
    _reset: () => {
      users.length = 0;
      nextId = 1;
    },
  };

  return { mockUsers: users, mockPool: pool };
});

vi.mock('../config/db.js', () => ({
  default: mockPool,
  query: (...args) => mockPool.query(...args),
}));

import { createApp } from '../app.js';
import { authorizeRole, getJwtSecret, verifyToken } from '../middleware/authMiddleware.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

describe('Database Schema (schema.sql)', () => {
  const schemaSql = fs.readFileSync(path.resolve(__dirname, '../schema.sql'), 'utf8');

  it('defines all 5 3NF normalized tables and admin seed', () => {
    expect(schemaSql).toMatch(/CREATE TABLE IF NOT EXISTS users/i);
    expect(schemaSql).toMatch(/CREATE TABLE IF NOT EXISTS house_projects/i);
    expect(schemaSql).toMatch(/CREATE TABLE IF NOT EXISTS blueprints/i);
    expect(schemaSql).toMatch(/CREATE TABLE IF NOT EXISTS styling_configs/i);
    expect(schemaSql).toMatch(/CREATE TABLE IF NOT EXISTS architect_reviews/i);
    expect(schemaSql).toMatch(/role IN \('user', 'architect', 'admin'\)/i);
    expect(schemaSql).toMatch(/rating BETWEEN 1 AND 5/i);
    expect(schemaSql).toContain('admin@archgen.com');
  });

  it('seeds admin@archgen.com with a valid bcryptjs hash for admin123', () => {
    const match = schemaSql.match(/'(\$2[aby]\$\d{2}\$[^']+)'/);
    expect(match).not.toBeNull();
    expect(bcrypt.compareSync('admin123', match[1])).toBe(true);
  });
});

describe('Auth API & Role Middleware', () => {
  const app = createApp();
  app.get('/api/test/admin-only', verifyToken, authorizeRole('admin'), (req, res) => {
    res.json({ ok: true, user: req.user });
  });
  app.get(
    '/api/test/review-only',
    verifyToken,
    authorizeRole('architect', 'admin'),
    (req, res) => {
      res.json({ ok: true, user: req.user });
    },
  );

  beforeEach(() => {
    mockPool._reset();
    vi.clearAllMocks();
  });

  it('registers a regular user with is_verified=true and returns a signed JWT', async () => {
    const res = await request(app).post('/api/auth/register').send({
      full_name: 'Ananya Nair',
      email: 'ananya@example.com',
      password: 'password123',
      role: 'user',
    });

    expect(res.status).toBe(201);
    expect(res.body.user.role).toBe('user');
    expect(res.body.user.is_verified).toBe(true);
    expect(res.body.token).toBeTruthy();

    const decoded = jwt.verify(res.body.token, getJwtSecret());
    expect(decoded.userId).toBe(res.body.user.id);
    expect(decoded.role).toBe('user');
    expect(bcrypt.compareSync('password123', mockUsers[0].password_hash)).toBe(true);
  });

  it('registers an architect with is_verified=false and blocks login until verified', async () => {
    const regRes = await request(app).post('/api/auth/register').send({
      full_name: 'Kavya Subramanian',
      email: 'kavya@arch.in',
      password: 'password123',
      role: 'architect',
    });

    expect(regRes.status).toBe(201);
    expect(regRes.body.user.role).toBe('architect');
    expect(regRes.body.user.is_verified).toBe(false);
    expect(regRes.body.token).toBeNull();

    const loginPending = await request(app).post('/api/auth/login').send({
      email: 'kavya@arch.in',
      password: 'password123',
    });

    expect(loginPending.status).toBe(403);
    expect(loginPending.body.error).toMatch(/pending admin verification/i);

    // Simulate admin verification
    mockUsers[0].is_verified = true;

    const loginVerified = await request(app).post('/api/auth/login').send({
      email: 'kavya@arch.in',
      password: 'password123',
    });

    expect(loginVerified.status).toBe(200);
    expect(loginVerified.body.token).toBeTruthy();
    expect(loginVerified.body.user.role).toBe('architect');
  });

  it('blocks self-registration as admin and rejects duplicate emails', async () => {
    const adminAttempt = await request(app).post('/api/auth/register').send({
      full_name: 'Fake Admin',
      email: 'fake@archgen.com',
      password: 'password123',
      role: 'admin',
    });
    expect(adminAttempt.status).toBe(403);

    await request(app).post('/api/auth/register').send({
      full_name: 'User One',
      email: 'dup@example.com',
      password: 'password123',
      role: 'user',
    });
    const dupRes = await request(app).post('/api/auth/register').send({
      full_name: 'User Two',
      email: 'dup@example.com',
      password: 'password123',
      role: 'user',
    });
    expect(dupRes.status).toBe(409);
  });

  it('rejects invalid credentials with 401', async () => {
    await request(app).post('/api/auth/register').send({
      full_name: 'Rohan Menon',
      email: 'rohan@example.com',
      password: 'password123',
      role: 'user',
    });

    const badPass = await request(app).post('/api/auth/login').send({
      email: 'rohan@example.com',
      password: 'wrongpassword',
    });
    expect(badPass.status).toBe(401);
  });

  it('enforces verifyToken (401) and authorizeRole (403) across roles', async () => {
    const unauthRes = await request(app).get('/api/test/admin-only');
    expect(unauthRes.status).toBe(401);

    const regUser = await request(app).post('/api/auth/register').send({
      full_name: 'Homeowner User',
      email: 'home@example.com',
      password: 'password123',
      role: 'user',
    });
    const userToken = regUser.body.token;

    const forbiddenAdmin = await request(app)
      .get('/api/test/admin-only')
      .set('Authorization', `Bearer ${userToken}`);
    expect(forbiddenAdmin.status).toBe(403);

    const meRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${userToken}`);
    expect(meRes.status).toBe(200);
    expect(meRes.body.user.email).toBe('home@example.com');

    const adminToken = jwt.sign({ userId: 99, role: 'admin' }, getJwtSecret());
    const allowedAdmin = await request(app)
      .get('/api/test/admin-only')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(allowedAdmin.status).toBe(200);
    expect(allowedAdmin.body.user.role).toBe('admin');
  });
});
