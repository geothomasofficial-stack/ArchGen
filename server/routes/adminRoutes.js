import express from 'express';
import pool from '../config/db.js';
import { authorizeRole, verifyToken } from '../middleware/authMiddleware.js';

const router = express.Router();

router.use(verifyToken, authorizeRole('admin'));

router.get('/architects', async (_req, res) => {
  try {
    const result = await pool.query(
      `SELECT id, full_name, email, role, is_verified, created_at
       FROM users
       WHERE role = 'architect'
       ORDER BY is_verified ASC, created_at DESC`,
    );
    return res.status(200).json({ architects: result.rows });
  } catch (err) {
    console.error('List architects error:', err);
    return res.status(500).json({ error: 'Unable to load architect accounts.' });
  }
});

router.patch('/architects/:id/verify', async (req, res) => {
  const architectId = Number(req.params.id);
  if (!Number.isInteger(architectId) || architectId <= 0) {
    return res.status(400).json({ error: 'Invalid architect ID.' });
  }

  try {
    const result = await pool.query(
      `UPDATE users
       SET is_verified = TRUE
       WHERE id = $1 AND role = 'architect'
       RETURNING id, full_name, email, role, is_verified, created_at`,
      [architectId],
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Architect account not found.' });
    }

    return res.status(200).json({ architect: result.rows[0] });
  } catch (err) {
    console.error('Verify architect error:', err);
    return res.status(500).json({ error: 'Unable to verify architect account.' });
  }
});

export default router;
