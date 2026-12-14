import express from 'express';
import pool from '../config/db.js';
import { authorizeRole, verifyToken } from '../middleware/authMiddleware.js';
import { LayoutValidationError, solveLayout } from '../utils/layoutSolver.js';

const router = express.Router();

router.use(verifyToken);

router.post('/', async (req, res) => {
  const body = req.body ?? {};
  const title = String(body.title ?? body.projectName ?? 'Untitled Residence').trim() || 'Untitled Residence';
  const plotWidth = Number(body.plotWidth ?? body.plot_width);
  const plotLength = Number(body.plotLength ?? body.plot_length);
  const floors = Number(body.floors ?? 1);
  const facing = String(body.facing ?? 'East').trim();
  const roofStyle = String(body.roofStyle ?? body.roof_style ?? 'Flat Modern').trim();

  const solverInputs = {
    plotWidth,
    plotLength,
    floors,
    facing,
    bedrooms: Number(body.bedrooms ?? 2),
    attachedBaths: Number(body.attachedBaths ?? 1),
    commonBaths: Number(body.commonBaths ?? 1),
    kitchenType: body.kitchenType ?? body.kitchenStyle ?? 'open',
    hasPorch: body.hasPorch !== false,
    roofStyle,
  };

  let layout;
  try {
    layout = await solveLayout(solverInputs);
  } catch (err) {
    if (err instanceof LayoutValidationError) {
      return res.status(400).json({ error: err.message });
    }
    console.error('Layout solver error:', err);
    return res.status(500).json({ error: 'Unable to solve floor plan layout.' });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const projResult = await client.query(
      `INSERT INTO house_projects (user_id, title, plot_width, plot_length, floors, facing, roof_style, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, 'draft')
       RETURNING id, user_id, title, plot_width, plot_length, floors, facing, roof_style, status, created_at`,
      [
        req.user.userId,
        title,
        layout.plotWidth,
        layout.plotLength,
        layout.floors,
        layout.facing,
        layout.roofStyle,
      ],
    );
    const project = projResult.rows[0];

    const bpResult = await client.query(
      `INSERT INTO blueprints (project_id, version_num, layout_json, total_sqft, estimated_cost)
       VALUES ($1, 1, $2::jsonb, $3, $4)
       RETURNING id, project_id, version_num, layout_json, total_sqft, estimated_cost, created_at`,
      [project.id, JSON.stringify(layout), layout.totalSqFt, layout.estimatedCost],
    );
    const blueprint = bpResult.rows[0];

    const styleResult = await client.query(
      `INSERT INTO styling_configs (blueprint_id, ext_wall_color, int_wall_color, roof_color, floor_texture)
       VALUES ($1, '#E2E8F0', '#F8FAFC', '#1E293B', 'wood')
       RETURNING id, blueprint_id, ext_wall_color, int_wall_color, roof_color, floor_texture, updated_at`,
      [blueprint.id],
    );
    const styling = styleResult.rows[0];

    await client.query('COMMIT');
    return res.status(201).json({ project, blueprint, styling });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('Create project DB error:', err);
    return res.status(500).json({ error: 'Unable to save project to database.' });
  } finally {
    client.release();
  }
});

router.get('/', async (req, res) => {
  try {
    if (req.user.role === 'architect' || req.user.role === 'admin') {
      const result = await pool.query(
        `SELECT p.id, p.user_id, p.title, p.plot_width, p.plot_length, p.floors,
                p.facing, p.roof_style, p.status, p.created_at,
                u.full_name AS owner_name, u.email AS owner_email,
                b.id AS blueprint_id, b.version_num, b.layout_json, b.total_sqft, b.estimated_cost,
                s.ext_wall_color, s.int_wall_color, s.roof_color, s.floor_texture,
                r.rating AS review_rating, r.comments AS review_comments, r.reviewed_at,
                rev.full_name AS reviewer_name
         FROM house_projects p
         JOIN users u ON u.id = p.user_id
         LEFT JOIN LATERAL (
           SELECT id, version_num, layout_json, total_sqft, estimated_cost
           FROM blueprints
           WHERE project_id = p.id
           ORDER BY version_num DESC
           LIMIT 1
         ) b ON true
         LEFT JOIN LATERAL (
           SELECT ext_wall_color, int_wall_color, roof_color, floor_texture
           FROM styling_configs
           WHERE blueprint_id = b.id
           LIMIT 1
         ) s ON true
         LEFT JOIN LATERAL (
           SELECT architect_id, rating, comments, reviewed_at
           FROM architect_reviews
           WHERE project_id = p.id
           ORDER BY reviewed_at DESC
           LIMIT 1
         ) r ON true
         LEFT JOIN users rev ON rev.id = r.architect_id
         WHERE p.status IN ('submitted', 'reviewed')
         ORDER BY p.created_at DESC`,
      );

      return res.status(200).json({ projects: result.rows });
    }

    const result = await pool.query(
      `SELECT p.id, p.user_id, p.title, p.plot_width, p.plot_length, p.floors,
              p.facing, p.roof_style, p.status, p.created_at,
              b.version_num, b.total_sqft, b.estimated_cost
       FROM house_projects p
       LEFT JOIN LATERAL (
         SELECT version_num, total_sqft, estimated_cost
         FROM blueprints
         WHERE project_id = p.id
         ORDER BY version_num DESC
         LIMIT 1
       ) b ON true
       WHERE p.user_id = $1
       ORDER BY p.created_at DESC`,
      [req.user.userId],
    );

    return res.status(200).json({ projects: result.rows });
  } catch (err) {
    console.error('List projects error:', err);
    return res.status(500).json({ error: 'Unable to load projects.' });
  }
});

router.get('/:id', async (req, res) => {
  const projectId = Number(req.params.id);
  if (!Number.isInteger(projectId) || projectId <= 0) {
    return res.status(400).json({ error: 'Invalid project ID.' });
  }

  try {
    const projResult = await pool.query(
      `SELECT p.id, p.user_id, p.title, p.plot_width, p.plot_length, p.floors,
              p.facing, p.roof_style, p.status, p.created_at,
              u.full_name AS owner_name, u.email AS owner_email
       FROM house_projects p
       LEFT JOIN users u ON u.id = p.user_id
       WHERE p.id = $1
       LIMIT 1`,
      [projectId],
    );

    const project = projResult.rows[0];
    if (!project) {
      return res.status(404).json({ error: 'Project not found.' });
    }

    const isOwner = project.user_id === req.user.userId;
    const isReviewer = req.user.role === 'architect' || req.user.role === 'admin';
    if (!isOwner && !isReviewer) {
      return res.status(403).json({ error: 'You do not have permission to view this project.' });
    }

    const bpResult = await pool.query(
      `SELECT id, project_id, version_num, layout_json, total_sqft, estimated_cost, created_at
       FROM blueprints
       WHERE project_id = $1
       ORDER BY version_num DESC
       LIMIT 1`,
      [projectId],
    );
    const blueprint = bpResult.rows[0] ?? null;

    let styling = null;
    if (blueprint) {
      const styleResult = await pool.query(
        `SELECT id, blueprint_id, ext_wall_color, int_wall_color, roof_color, floor_texture, updated_at
         FROM styling_configs
         WHERE blueprint_id = $1
         LIMIT 1`,
        [blueprint.id],
      );
      styling = styleResult.rows[0] ?? null;
    }

    const reviewsResult = await pool.query(
      `SELECT ar.id, ar.project_id, ar.architect_id, ar.rating, ar.comments, ar.reviewed_at,
              u.full_name AS architect_name
       FROM architect_reviews ar
       LEFT JOIN users u ON u.id = ar.architect_id
       WHERE ar.project_id = $1
       ORDER BY ar.reviewed_at DESC`,
      [projectId],
    );

    return res.status(200).json({
      project,
      blueprint,
      styling,
      reviews: reviewsResult.rows,
    });
  } catch (err) {
    console.error('Get project error:', err);
    return res.status(500).json({ error: 'Unable to load project details.' });
  }
});

router.post('/:id/submit', async (req, res) => {
  const projectId = Number(req.params.id);
  if (!Number.isInteger(projectId) || projectId <= 0) {
    return res.status(400).json({ error: 'Invalid project ID.' });
  }

  try {
    const existing = await pool.query(
      `SELECT id, user_id, status
       FROM house_projects
       WHERE id = $1
       LIMIT 1`,
      [projectId],
    );

    const project = existing.rows[0];
    if (!project) {
      return res.status(404).json({ error: 'Project not found.' });
    }

    if (project.user_id !== req.user.userId && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'You do not have permission to submit this project.' });
    }

    const updated = await pool.query(
      `UPDATE house_projects
       SET status = 'submitted'
       WHERE id = $1
       RETURNING id, user_id, title, plot_width, plot_length, floors, facing, roof_style, status, created_at`,
      [projectId],
    );

    return res.status(200).json({ project: updated.rows[0] });
  } catch (err) {
    console.error('Submit project error:', err);
    return res.status(500).json({ error: 'Unable to submit project for review.' });
  }
});

router.post('/:id/reviews', authorizeRole('architect'), async (req, res) => {
  const projectId = Number(req.params.id);
  if (!Number.isInteger(projectId) || projectId <= 0) {
    return res.status(400).json({ error: 'Invalid project ID.' });
  }

  const rating = Number(req.body?.rating);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    return res.status(400).json({ error: 'Rating must be an integer between 1 and 5.' });
  }

  const comments = String(req.body?.comments ?? '').trim();

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const projCheck = await client.query(
      'SELECT id, status FROM house_projects WHERE id = $1 LIMIT 1',
      [projectId],
    );
    if (projCheck.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Project not found.' });
    }

    const reviewRes = await client.query(
      `INSERT INTO architect_reviews (project_id, architect_id, rating, comments)
       VALUES ($1, $2, $3, $4)
       RETURNING id, project_id, architect_id, rating, comments, reviewed_at`,
      [projectId, req.user.userId, rating, comments],
    );

    const projRes = await client.query(
      `UPDATE house_projects
       SET status = 'reviewed'
       WHERE id = $1
       RETURNING id, user_id, title, plot_width, plot_length, floors, facing, roof_style, status, created_at`,
      [projectId],
    );

    await client.query('COMMIT');
    return res.status(201).json({
      review: reviewRes.rows[0],
      project: projRes.rows[0],
    });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('Create review error:', err);
    return res.status(500).json({ error: 'Unable to submit architect review.' });
  } finally {
    client.release();
  }
});

export default router;
