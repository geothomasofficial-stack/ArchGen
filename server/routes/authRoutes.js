import express from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import pool from '../config/db.js';
import { getJwtSecret, verifyToken } from '../middleware/authMiddleware.js';

const router = express.Router();

const ALLOWED_SIGNUP_ROLES = new Set(['user', 'architect']);

function signAuthToken(user) {
  return jwt.sign(
    { userId: user.id, role: user.role },
    getJwtSecret(),
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' },
  );
}

router.post('/register', async (req, res) => {
  try {
    const rawName = req.body?.full_name ?? req.body?.name ?? '';
    const fullName = String(rawName).trim();
    const email = String(req.body?.email ?? '').trim().toLowerCase();
    const password = String(req.body?.password ?? '');
    const requestedRole = String(req.body?.role ?? 'user').trim().toLowerCase();

    if (!fullName || !email || !password) {
      return res.status(400).json({
        error: 'Full name, email, and password are required.',
      });
    }

    if (password.length < 6) {
      return res.status(400).json({
        error: 'Password must be at least 6 characters long.',
      });
    }

    if (requestedRole === 'admin') {
      return res.status(403).json({
        error: 'Admin accounts cannot be self-registered.',
      });
    }

    if (!ALLOWED_SIGNUP_ROLES.has(requestedRole)) {
      return res.status(400).json({
        error: "Invalid role. Allowed roles are 'user' and 'architect'.",
      });
    }

    const isVerified = requestedRole === 'architect' ? false : true;
    const passwordHash = await bcrypt.hash(password, 10);

    const result = await pool.query(
      `INSERT INTO users (full_name, email, password_hash, role, is_verified)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, full_name, email, role, is_verified, created_at`,
      [fullName, email, passwordHash, requestedRole, isVerified],
    );

    const user = result.rows[0];

    if (!user.is_verified) {
      return res.status(201).json({
        message: 'Architect account registered and pending admin verification.',
        user,
        token: null,
      });
    }

    const token = signAuthToken(user);
    return res.status(201).json({
      message: 'Account created successfully.',
      user,
      token,
    });
  } catch (err) {
    if (err?.code === '23505') {
      return res.status(409).json({
        error: 'An account with this email already exists.',
      });
    }
    console.error('Register error:', err);
    return res.status(500).json({ error: 'Unable to register account.' });
  }
});

router.post('/login', async (req, res) => {
  try {
    const email = String(req.body?.email ?? '').trim().toLowerCase();
    const password = String(req.body?.password ?? '');

    if (!email || !password) {
      return res.status(400).json({
        error: 'Email and password are required.',
      });
    }

    const result = await pool.query(
      `SELECT id, full_name, email, password_hash, role, is_verified, created_at
       FROM users
       WHERE email = $1
       LIMIT 1`,
      [email],
    );

    const user = result.rows[0];
    if (!user) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const passwordMatches = await bcrypt.compare(password, user.password_hash);
    if (!passwordMatches) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    if (user.role === 'architect' && !user.is_verified) {
      return res.status(403).json({
        error:
          'Your architect account is pending admin verification. Please wait for approval before signing in.',
      });
    }

    if (!user.is_verified) {
      return res.status(403).json({
        error: 'Your account is not verified or has been disabled.',
      });
    }

    const token = signAuthToken(user);
    return res.status(200).json({
      message: 'Signed in successfully.',
      token,
      user: {
        id: user.id,
        full_name: user.full_name,
        email: user.email,
        role: user.role,
        is_verified: user.is_verified,
        created_at: user.created_at,
      },
    });
  } catch (err) {
    console.error('Login error:', err);
    return res.status(500).json({ error: 'Unable to sign in.' });
  }
});

router.get('/me', verifyToken, async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT id, full_name, email, role, is_verified, created_at
       FROM users
       WHERE id = $1
       LIMIT 1`,
      [req.user.userId],
    );

    const user = result.rows[0];
    if (!user) {
      return res.status(404).json({ error: 'User not found.' });
    }

    return res.status(200).json({ user });
  } catch (err) {
    console.error('Fetch current user error:', err);
    return res.status(500).json({ error: 'Unable to load user profile.' });
  }
});

export default router;
