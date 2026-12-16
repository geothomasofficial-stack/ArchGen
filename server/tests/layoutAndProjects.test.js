import jwt from 'jsonwebtoken';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { store, mockPool } = vi.hoisted(() => {
  const data = {
    projects: [],
    blueprints: [],
    stylings: [],
    reviews: [],
    nextProjId: 1,
    nextBpId: 1,
    nextStyleId: 1,
    nextReviewId: 1,
  };

  const runQuery = async (sql, params = []) => {
    const q = sql.replace(/\s+/g, ' ').trim();

    if (q === 'BEGIN' || q === 'COMMIT' || q === 'ROLLBACK') {
      return { rows: [] };
    }

    if (q.startsWith('INSERT INTO house_projects')) {
      const [user_id, title, plot_width, plot_length, floors, facing, roof_style] = params;
      const row = {
        id: data.nextProjId++,
        user_id,
        title,
        plot_width,
        plot_length,
        floors,
        facing,
        roof_style,
        status: 'draft',
        created_at: new Date().toISOString(),
      };
      data.projects.push(row);
      return { rows: [row] };
    }

    if (q.startsWith('INSERT INTO blueprints')) {
      const [project_id, rawJson, total_sqft, estimated_cost] = params;
      const row = {
        id: data.nextBpId++,
        project_id,
        version_num: 1,
        layout_json: typeof rawJson === 'string' ? JSON.parse(rawJson) : rawJson,
        total_sqft,
        estimated_cost,
        created_at: new Date().toISOString(),
      };
      data.blueprints.push(row);
      return { rows: [row] };
    }

    if (q.startsWith('INSERT INTO styling_configs')) {
      const [blueprint_id] = params;
      const row = {
        id: data.nextStyleId++,
        blueprint_id,
        ext_wall_color: '#E2E8F0',
        int_wall_color: '#F8FAFC',
        roof_color: '#1E293B',
        floor_texture: 'wood',
        updated_at: new Date().toISOString(),
      };
      data.stylings.push(row);
      return { rows: [row] };
    }

    if (q.includes("WHERE p.status IN ('submitted', 'reviewed')")) {
      const rows = data.projects
        .filter((p) => p.status === 'submitted' || p.status === 'reviewed')
        .map((p) => {
          const bp = data.blueprints.find((b) => b.project_id === p.id);
          const st = bp ? data.stylings.find((s) => s.blueprint_id === bp.id) : null;
          const rv = data.reviews.find((r) => r.project_id === p.id);
          return {
            ...p,
            owner_name: `Owner ${p.user_id}`,
            owner_email: `owner${p.user_id}@example.com`,
            blueprint_id: bp?.id ?? null,
            version_num: bp?.version_num ?? null,
            layout_json: bp?.layout_json ?? null,
            total_sqft: bp?.total_sqft ?? null,
            estimated_cost: bp?.estimated_cost ?? null,
            ext_wall_color: st?.ext_wall_color ?? null,
            int_wall_color: st?.int_wall_color ?? null,
            roof_color: st?.roof_color ?? null,
            floor_texture: st?.floor_texture ?? null,
            review_rating: rv?.rating ?? null,
            review_comments: rv?.comments ?? null,
            reviewed_at: rv?.reviewed_at ?? null,
            reviewer_name: rv ? 'Architect' : null,
          };
        });
      return { rows };
    }

    if (q.includes('FROM house_projects p LEFT JOIN LATERAL') && q.includes('WHERE p.user_id = $1')) {
      const [userId] = params;
      const rows = data.projects
        .filter((p) => p.user_id === userId)
        .map((p) => {
          const bp = data.blueprints.find((b) => b.project_id === p.id);
          return {
            ...p,
            version_num: bp?.version_num ?? null,
            total_sqft: bp?.total_sqft ?? null,
            estimated_cost: bp?.estimated_cost ?? null,
          };
        });
      return { rows };
    }

    if (
      q.includes('FROM house_projects') &&
      (q.includes('WHERE id = $1') || q.includes('WHERE p.id = $1')) &&
      q.startsWith('SELECT')
    ) {
      const [id] = params;
      const found = data.projects.find((p) => p.id === id);
      return { rows: found ? [{ ...found, owner_name: `Owner ${found.user_id}` }] : [] };
    }

    if (q.includes('FROM blueprints b JOIN house_projects p')) {
      const [bpId] = params;
      const bp = data.blueprints.find((b) => b.id === bpId);
      if (!bp) return { rows: [] };
      const proj = data.projects.find((p) => p.id === bp.project_id);
      const st = data.stylings.find((s) => s.blueprint_id === bp.id);
      return {
        rows: [
          {
            ...bp,
            user_id: proj?.user_id,
            facing: proj?.facing,
            roof_style: proj?.roof_style,
            ext_wall_color: st?.ext_wall_color,
            int_wall_color: st?.int_wall_color,
            roof_color: st?.roof_color,
            floor_texture: st?.floor_texture,
          },
        ],
      };
    }

    if (q.startsWith('UPDATE blueprints SET layout_json = $1::jsonb')) {
      const [rawJson, totalSqFt, bpId] = params;
      const bp = data.blueprints.find((b) => b.id === bpId);
      if (!bp) return { rows: [] };
      bp.layout_json = typeof rawJson === 'string' ? JSON.parse(rawJson) : rawJson;
      bp.total_sqft = totalSqFt;
      return { rows: [bp] };
    }

    if (q.startsWith('UPDATE styling_configs SET')) {
      const [ext, intC, roof, tex, bpId] = params;
      const st = data.stylings.find((s) => s.blueprint_id === bpId);
      if (!st) return { rows: [] };
      if (ext) st.ext_wall_color = ext;
      if (intC) st.int_wall_color = intC;
      if (roof) st.roof_color = roof;
      if (tex) st.floor_texture = tex;
      st.updated_at = new Date().toISOString();
      return { rows: [st] };
    }

    if (q.startsWith('UPDATE house_projects SET status =')) {
      const [projId] = params;
      const proj = data.projects.find((p) => p.id === projId);
      if (!proj) return { rows: [] };
      proj.status = q.includes("'submitted'") ? 'submitted' : 'reviewed';
      return { rows: [proj] };
    }

    if (q.startsWith('INSERT INTO architect_reviews')) {
      const [project_id, architect_id, rating, comments] = params;
      const row = {
        id: data.nextReviewId++,
        project_id,
        architect_id,
        rating,
        comments,
        reviewed_at: new Date().toISOString(),
      };
      data.reviews.push(row);
      return { rows: [row] };
    }

    if (q.includes('FROM architect_reviews ar')) {
      const [projectId] = params;
      return { rows: data.reviews.filter((r) => r.project_id === projectId) };
    }

    if (q.includes('FROM blueprints WHERE project_id = $1')) {
      const [projectId] = params;
      const bps = data.blueprints.filter((b) => b.project_id === projectId);
      return { rows: bps.length ? [bps[bps.length - 1]] : [] };
    }

    if (q.includes('FROM styling_configs WHERE blueprint_id = $1')) {
      const [blueprintId] = params;
      const found = data.stylings.find((s) => s.blueprint_id === blueprintId);
      return { rows: found ? [found] : [] };
    }

    return { rows: [] };
  };

  const pool = {
    query: vi.fn(runQuery),
    connect: vi.fn(async () => ({
      query: vi.fn(runQuery),
      release: vi.fn(),
    })),
    _reset: () => {
      data.projects.length = 0;
      data.blueprints.length = 0;
      data.stylings.length = 0;
      data.reviews.length = 0;
      data.nextProjId = 1;
      data.nextBpId = 1;
      data.nextStyleId = 1;
      data.nextReviewId = 1;
    },
  };

  return { store: data, mockPool: pool };
});

vi.mock('../config/db.js', () => ({
  default: mockPool,
  query: (...args) => mockPool.query(...args),
}));

import { createApp } from '../app.js';
import { getJwtSecret } from '../middleware/authMiddleware.js';
import {
  LayoutValidationError,
  computeBuildableFootprint,
  solveDeterministicLayout,
  solveLayout,
  validateLayoutGeometry,
} from '../utils/layoutSolver.js';

describe('Layout Solver (utils/layoutSolver.js)', () => {
  afterEach(() => {
    delete process.env.GEMINI_API_KEY;
    vi.restoreAllMocks();
  });

  it('applies 3ft front and 2ft side/rear setbacks across all 4 facings', () => {
    const south = computeBuildableFootprint(40, 60, 'South');
    expect(south).toMatchObject({ x: 2, y: 2, w: 36, d: 55 });

    const north = computeBuildableFootprint(40, 60, 'North');
    expect(north).toMatchObject({ x: 2, y: 3, w: 36, d: 55 });

    const east = computeBuildableFootprint(40, 60, 'East');
    expect(east).toMatchObject({ x: 2, y: 2, w: 35, d: 56 });

    const west = computeBuildableFootprint(40, 60, 'West');
    expect(west).toMatchObject({ x: 3, y: 2, w: 35, d: 56 });
  });

  it('produces valid non-overlapping layouts across 54 varied inputs (3-15 cents, 1-2 floors, 1-4 beds)', () => {
    const plotSizes = [
      [30, 44], // ~3.0 cents
      [36, 50], // ~4.1 cents
      [40, 60], // ~5.5 cents
      [45, 75], // ~7.7 cents
      [50, 88], // ~10.1 cents
      [60, 108], // ~14.9 cents
    ];
    const facings = ['North', 'East', 'South', 'West'];
    let count = 0;

    for (const [plotWidth, plotLength] of plotSizes) {
      for (const floors of [1, 2]) {
        for (const bedrooms of [2, 3, 4]) {
          if (floors === 1 && bedrooms === 4 && plotWidth < 40) continue;
          for (const facing of facings) {
            const layout = solveDeterministicLayout({
              plotWidth,
              plotLength,
              floors,
              facing,
              bedrooms,
              attachedBaths: Math.min(2, bedrooms),
              commonBaths: 1,
              kitchenType: count % 2 === 0 ? 'open' : 'closed',
              hasPorch: count % 3 !== 0,
              roofStyle: 'Flat Modern',
            });

            const check = validateLayoutGeometry(layout);
            expect(check.valid, `${plotWidth}x${plotLength} F${floors} B${bedrooms} ${facing}: ${check.errors.join(', ')}`).toBe(true);

            if (floors === 2) {
              const s1 = layout.rooms.find((r) => r.id === 'stair_f1');
              const s2 = layout.rooms.find((r) => r.id === 'stair_f2');
              expect(s1).toBeTruthy();
              expect(s2).toBeTruthy();
              expect({ x: s1.x, y: s1.y, w: s1.w, d: s1.d }).toEqual({
                x: s2.x,
                y: s2.y,
                w: s2.w,
                d: s2.d,
              });
            }

            count += 1;
          }
        }
      }
    }
    expect(count).toBeGreaterThanOrEqual(50);
  });

  it('rejects plots that are too small with LayoutValidationError', () => {
    expect(() =>
      solveDeterministicLayout({
        plotWidth: 18,
        plotLength: 20,
        floors: 1,
        facing: 'East',
        bedrooms: 2,
      }),
    ).toThrow(LayoutValidationError);
  });

  it('falls back cleanly when Gemini returns overlapping/out-of-bounds coordinates', async () => {
    process.env.GEMINI_API_KEY = 'fake-test-key';
    const base = solveDeterministicLayout({
      plotWidth: 40,
      plotLength: 60,
      floors: 1,
      facing: 'South',
      bedrooms: 2,
      attachedBaths: 1,
      commonBaths: 1,
      kitchenType: 'open',
      hasPorch: true,
    });

    // Return invalid overlapping rooms from mocked Gemini
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        candidates: [
          {
            content: {
              parts: [
                {
                  text: JSON.stringify({
                    rooms: base.rooms.map((r) => ({ id: r.id, x: 2, y: 2, w: 30, d: 30 })),
                  }),
                },
              ],
            },
          },
        ],
      }),
    });

    const result = await solveLayout({
      plotWidth: 40,
      plotLength: 60,
      floors: 1,
      facing: 'South',
      bedrooms: 2,
      attachedBaths: 1,
      commonBaths: 1,
      kitchenType: 'open',
      hasPorch: true,
    });

    expect(result.generator).toBe('deterministic-zone-solver');
    expect(validateLayoutGeometry(result).valid).toBe(true);
  });
});

describe('Projects API (/api/projects)', () => {
  const app = createApp();
  const user1Token = jwt.sign({ userId: 10, role: 'user' }, getJwtSecret());
  const user2Token = jwt.sign({ userId: 20, role: 'user' }, getJwtSecret());

  beforeEach(() => {
    mockPool._reset();
    vi.clearAllMocks();
  });

  it('blocks unauthenticated requests with 401', async () => {
    const res = await request(app).get('/api/projects');
    expect(res.status).toBe(401);
  });

  it('creates project, blueprint v1, and default styling_configs on POST /api/projects', async () => {
    const res = await request(app)
      .post('/api/projects')
      .set('Authorization', `Bearer ${user1Token}`)
      .send({
        title: 'Cedar Ridge Residence',
        plotWidth: 40,
        plotLength: 60,
        floors: 2,
        facing: 'East',
        bedrooms: 3,
        attachedBaths: 2,
        commonBaths: 1,
        kitchenType: 'open',
        hasPorch: true,
        roofStyle: 'Flat Modern',
      });

    expect(res.status).toBe(201);
    expect(res.body.project.id).toBe(1);
    expect(res.body.project.user_id).toBe(10);
    expect(res.body.blueprint.version_num).toBe(1);
    expect(res.body.blueprint.layout_json.rooms.length).toBeGreaterThan(5);
    expect(res.body.styling.ext_wall_color).toBe('#E2E8F0');
    expect(store.projects).toHaveLength(1);
    expect(store.blueprints).toHaveLength(1);
    expect(store.stylings).toHaveLength(1);
  });

  it('returns 400 when plot is too small', async () => {
    const res = await request(app)
      .post('/api/projects')
      .set('Authorization', `Bearer ${user1Token}`)
      .send({
        title: 'Tiny Plot',
        plotWidth: 16,
        plotLength: 18,
        floors: 1,
        facing: 'South',
        bedrooms: 3,
      });

    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/too small/i);
  });

  it('lists only the logged-in user projects and enforces ownership on GET /api/projects/:id', async () => {
    await request(app)
      .post('/api/projects')
      .set('Authorization', `Bearer ${user1Token}`)
      .send({
        title: 'Owner 1 House',
        plotWidth: 40,
        plotLength: 60,
        floors: 1,
        facing: 'South',
        bedrooms: 2,
      });

    const listUser1 = await request(app)
      .get('/api/projects')
      .set('Authorization', `Bearer ${user1Token}`);
    expect(listUser1.status).toBe(200);
    expect(listUser1.body.projects).toHaveLength(1);

    const listUser2 = await request(app)
      .get('/api/projects')
      .set('Authorization', `Bearer ${user2Token}`);
    expect(listUser2.status).toBe(200);
    expect(listUser2.body.projects).toHaveLength(0);

    const ownerGet = await request(app)
      .get('/api/projects/1')
      .set('Authorization', `Bearer ${user1Token}`);
    expect(ownerGet.status).toBe(200);
    expect(ownerGet.body.project.title).toBe('Owner 1 House');
    expect(ownerGet.body.blueprint.layout_json.rooms.length).toBeGreaterThan(0);
    expect(ownerGet.body.styling.floor_texture).toBe('wood');

    const forbiddenGet = await request(app)
      .get('/api/projects/1')
      .set('Authorization', `Bearer ${user2Token}`);
    expect(forbiddenGet.status).toBe(403);

    const notFoundGet = await request(app)
      .get('/api/projects/999')
      .set('Authorization', `Bearer ${user1Token}`);
    expect(notFoundGet.status).toBe(404);
  });

  it('updates blueprint layout, updates styling, submits project, and records architect review', async () => {
    const createRes = await request(app)
      .post('/api/projects')
      .set('Authorization', `Bearer ${user1Token}`)
      .send({
        title: 'Banyan Villa',
        plotWidth: 40,
        plotLength: 60,
        floors: 1,
        facing: 'East',
        bedrooms: 2,
      });
    const projId = createRes.body.project.id;
    const bpId = createRes.body.blueprint.id;
    const updatedLayout = {
      ...createRes.body.blueprint.layout_json,
      rooms: createRes.body.blueprint.layout_json.rooms.map((r, idx) =>
        idx === 0 ? { ...r, name: 'Grand Living', w: r.w + 1, sqft: Math.round((r.w + 1) * r.d) } : r,
      ),
    };

    const bpUpdate = await request(app)
      .put(`/api/blueprints/${bpId}`)
      .set('Authorization', `Bearer ${user1Token}`)
      .send({ layout_json: updatedLayout });
    expect(bpUpdate.status).toBe(200);
    expect(bpUpdate.body.blueprint.layout_json.rooms[0].name).toBe('Grand Living');

    const stylePatch = await request(app)
      .patch(`/api/blueprints/${bpId}/style`)
      .set('Authorization', `Bearer ${user1Token}`)
      .send({ ext_wall_color: '#D6C7B2', floor_texture: 'granite' });
    expect(stylePatch.status).toBe(200);
    expect(stylePatch.body.styling.ext_wall_color).toBe('#D6C7B2');
    expect(stylePatch.body.styling.floor_texture).toBe('granite');

    const submitForbidden = await request(app)
      .post(`/api/projects/${projId}/submit`)
      .set('Authorization', `Bearer ${user2Token}`);
    expect(submitForbidden.status).toBe(403);

    const submitOk = await request(app)
      .post(`/api/projects/${projId}/submit`)
      .set('Authorization', `Bearer ${user1Token}`);
    expect(submitOk.status).toBe(200);
    expect(submitOk.body.project.status).toBe('submitted');

    const archToken = jwt.sign({ userId: 30, role: 'architect' }, getJwtSecret());
    const archList = await request(app)
      .get('/api/projects')
      .set('Authorization', `Bearer ${archToken}`);
    expect(archList.status).toBe(200);
    expect(archList.body.projects).toHaveLength(1);
    expect(archList.body.projects[0].owner_name).toBe('Owner 10');

    const userReviewForbidden = await request(app)
      .post(`/api/projects/${projId}/reviews`)
      .set('Authorization', `Bearer ${user1Token}`)
      .send({ rating: 5, comments: 'Self review' });
    expect(userReviewForbidden.status).toBe(403);

    const reviewRes = await request(app)
      .post(`/api/projects/${projId}/reviews`)
      .set('Authorization', `Bearer ${archToken}`)
      .send({ rating: 5, comments: 'Good setback clearance and cross ventilation.' });
    expect(reviewRes.status).toBe(201);
    expect(reviewRes.body.project.status).toBe('reviewed');
    expect(reviewRes.body.review.rating).toBe(5);

    const getWithReview = await request(app)
      .get(`/api/projects/${projId}`)
      .set('Authorization', `Bearer ${user1Token}`);
    expect(getWithReview.status).toBe(200);
    expect(getWithReview.body.reviews).toHaveLength(1);
  });

  it('returns deterministic AI styling & layout suggestions when GEMINI_API_KEY is absent and enforces auth', async () => {
    delete process.env.GEMINI_API_KEY;

    const createRes = await request(app)
      .post('/api/projects')
      .set('Authorization', `Bearer ${user1Token}`)
      .send({
        title: 'Kerala Heritage Home',
        plotWidth: 40,
        plotLength: 60,
        floors: 1,
        facing: 'East',
        bedrooms: 2,
      });

    const bpId = createRes.body.blueprint.id;

    const unauth = await request(app)
      .post(`/api/blueprints/${bpId}/ai-suggest`)
      .send({ prompt: 'Suggest a warm Kerala exterior color palette' });
    expect(unauth.status).toBe(401);

    const forbidden = await request(app)
      .post(`/api/blueprints/${bpId}/ai-suggest`)
      .set('Authorization', `Bearer ${user2Token}`)
      .send({ prompt: 'Suggest a warm Kerala exterior color palette' });
    expect(forbidden.status).toBe(403);

    const emptyPrompt = await request(app)
      .post(`/api/blueprints/${bpId}/ai-suggest`)
      .set('Authorization', `Bearer ${user1Token}`)
      .send({ prompt: '   ' });
    expect(emptyPrompt.status).toBe(400);

    const keralaRes = await request(app)
      .post(`/api/blueprints/${bpId}/ai-suggest`)
      .set('Authorization', `Bearer ${user1Token}`)
      .send({
        prompt: 'Suggest a warm Kerala exterior color palette',
        layout_json: createRes.body.blueprint.layout_json,
        styling_configs: createRes.body.styling,
      });

    expect(keralaRes.status).toBe(200);
    expect(keralaRes.body.source).toBe('deterministic');
    expect(keralaRes.body.suggestion.ext_wall_color).toBe('#9A4A3A');
    expect(keralaRes.body.suggestion.roof_color).toBe('#9A3412');
    expect(keralaRes.body.suggestion.floor_texture).toBe('wood');
    expect(keralaRes.body.suggestion.explanation).toMatch(/40 × 60 ft/i);
  });
});
