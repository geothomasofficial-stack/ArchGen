import express from 'express';
import pool from '../config/db.js';
import { verifyToken } from '../middleware/authMiddleware.js';
import { handleBlueprintAiSuggest } from './projectRoutes.js';

const router = express.Router();

router.use(verifyToken);

async function getAuthorizedBlueprint(blueprintId, reqUser) {
  const result = await pool.query(
    `SELECT b.id, b.project_id, p.user_id
     FROM blueprints b
     JOIN house_projects p ON p.id = b.project_id
     WHERE b.id = $1
     LIMIT 1`,
    [blueprintId],
  );
  const row = result.rows[0];
  if (!row) {
    return { errorStatus: 404, error: 'Blueprint not found.' };
  }
  if (row.user_id !== reqUser.userId && reqUser.role !== 'admin') {
    return { errorStatus: 403, error: 'You do not have permission to modify this blueprint.' };
  }
  return { blueprint: row };
}

router.put('/:id', async (req, res) => {
  const blueprintId = Number(req.params.id);
  if (!Number.isInteger(blueprintId) || blueprintId <= 0) {
    return res.status(400).json({ error: 'Invalid blueprint ID.' });
  }

  const nextLayout = req.body?.layout_json ?? req.body?.layout;
  if (!nextLayout || typeof nextLayout !== 'object' || !Array.isArray(nextLayout.rooms)) {
    return res.status(400).json({ error: 'A valid layout_json object with rooms is required.' });
  }

  try {
    const authCheck = await getAuthorizedBlueprint(blueprintId, req.user);
    if (authCheck.errorStatus) {
      return res.status(authCheck.errorStatus).json({ error: authCheck.error });
    }

    const computedSqFt = Number.isFinite(Number(nextLayout.totalSqFt))
      ? Math.round(Number(nextLayout.totalSqFt))
      : Math.round(
          nextLayout.rooms.reduce((sum, r) => sum + (Number(r.sqft) || Number(r.w) * Number(r.d) || 0), 0),
        );

    const normalizedLayout = {
      ...nextLayout,
      totalSqFt: computedSqFt,
    };

    const updated = await pool.query(
      `UPDATE blueprints
       SET layout_json = $1::jsonb,
           total_sqft = $2
       WHERE id = $3
       RETURNING id, project_id, version_num, layout_json, total_sqft, estimated_cost, created_at`,
      [JSON.stringify(normalizedLayout), computedSqFt, blueprintId],
    );

    return res.status(200).json({ blueprint: updated.rows[0] });
  } catch (err) {
    console.error('Update blueprint error:', err);
    return res.status(500).json({ error: 'Unable to update blueprint layout.' });
  }
});

router.patch('/:id/style', async (req, res) => {
  const blueprintId = Number(req.params.id);
  if (!Number.isInteger(blueprintId) || blueprintId <= 0) {
    return res.status(400).json({ error: 'Invalid blueprint ID.' });
  }

  const body = req.body ?? {};
  const extWallColor = body.ext_wall_color ?? body.extWallColor ?? null;
  const intWallColor = body.int_wall_color ?? body.intWallColor ?? null;
  const roofColor = body.roof_color ?? body.roofColor ?? null;
  const floorTexture = body.floor_texture ?? body.floorTexture ?? null;

  if (!extWallColor && !intWallColor && !roofColor && !floorTexture) {
    return res.status(400).json({ error: 'At least one styling field is required.' });
  }

  try {
    const authCheck = await getAuthorizedBlueprint(blueprintId, req.user);
    if (authCheck.errorStatus) {
      return res.status(authCheck.errorStatus).json({ error: authCheck.error });
    }

    const updated = await pool.query(
      `UPDATE styling_configs
       SET ext_wall_color = COALESCE($1, ext_wall_color),
           int_wall_color = COALESCE($2, int_wall_color),
           roof_color = COALESCE($3, roof_color),
           floor_texture = COALESCE($4, floor_texture),
           updated_at = NOW()
       WHERE blueprint_id = $5
       RETURNING id, blueprint_id, ext_wall_color, int_wall_color, roof_color, floor_texture, updated_at`,
      [extWallColor, intWallColor, roofColor, floorTexture, blueprintId],
    );

    if (updated.rows.length > 0) {
      return res.status(200).json({ styling: updated.rows[0] });
    }

    const inserted = await pool.query(
      `INSERT INTO styling_configs (blueprint_id, ext_wall_color, int_wall_color, roof_color, floor_texture)
       VALUES ($1, COALESCE($2, '#E2E8F0'), COALESCE($3, '#F8FAFC'), COALESCE($4, '#1E293B'), COALESCE($5, 'wood'))
       RETURNING id, blueprint_id, ext_wall_color, int_wall_color, roof_color, floor_texture, updated_at`,
      [blueprintId, extWallColor, intWallColor, roofColor, floorTexture],
    );

    return res.status(200).json({ styling: inserted.rows[0] });
  } catch (err) {
    console.error('Update styling error:', err);
    return res.status(500).json({ error: 'Unable to update material styling.' });
  }
});

router.post('/:id/ai-suggest', handleBlueprintAiSuggest);

export default router;
