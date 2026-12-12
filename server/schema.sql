-- ArchGen 3D PostgreSQL Schema (3NF Normalized)

CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  full_name VARCHAR(120) NOT NULL,
  email VARCHAR(255) NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role VARCHAR(20) NOT NULL CHECK (role IN ('user', 'architect', 'admin')),
  is_verified BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS house_projects (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title VARCHAR(160) NOT NULL,
  plot_width NUMERIC(8, 2) NOT NULL CHECK (plot_width > 0),
  plot_length NUMERIC(8, 2) NOT NULL CHECK (plot_length > 0),
  floors INTEGER NOT NULL DEFAULT 1 CHECK (floors IN (1, 2)),
  facing VARCHAR(20) NOT NULL,
  roof_style VARCHAR(30) NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'draft',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS blueprints (
  id SERIAL PRIMARY KEY,
  project_id INTEGER NOT NULL REFERENCES house_projects(id) ON DELETE CASCADE,
  version_num INTEGER NOT NULL DEFAULT 1,
  layout_json JSONB NOT NULL,
  total_sqft NUMERIC(10, 2),
  estimated_cost NUMERIC(12, 2),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (project_id, version_num)
);

CREATE TABLE IF NOT EXISTS styling_configs (
  id SERIAL PRIMARY KEY,
  blueprint_id INTEGER NOT NULL REFERENCES blueprints(id) ON DELETE CASCADE,
  ext_wall_color VARCHAR(20),
  int_wall_color VARCHAR(20),
  roof_color VARCHAR(20),
  floor_texture VARCHAR(30),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS architect_reviews (
  id SERIAL PRIMARY KEY,
  project_id INTEGER NOT NULL REFERENCES house_projects(id) ON DELETE CASCADE,
  architect_id INTEGER NOT NULL REFERENCES users(id),
  rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comments TEXT,
  reviewed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_house_projects_user_id ON house_projects(user_id);
CREATE INDEX IF NOT EXISTS idx_blueprints_project_id ON blueprints(project_id);
CREATE INDEX IF NOT EXISTS idx_styling_configs_blueprint_id ON styling_configs(blueprint_id);
CREATE INDEX IF NOT EXISTS idx_architect_reviews_project_id ON architect_reviews(project_id);

-- Default Admin seed (admin@archgen.com / admin123)
INSERT INTO users (full_name, email, password_hash, role, is_verified)
VALUES (
  'System Admin',
  'admin@archgen.com',
  '$2b$10$T6kabTeLR3QMKS7UOAOMF.ozkP4e8rKxCH8WPnFii36AjlkdBjIOG',
  'admin',
  TRUE
)
ON CONFLICT (email) DO NOTHING;
