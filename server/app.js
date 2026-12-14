import cors from 'cors';
import express from 'express';
import adminRoutes from './routes/adminRoutes.js';
import authRoutes from './routes/authRoutes.js';
import blueprintRoutes from './routes/blueprintRoutes.js';
import projectRoutes from './routes/projectRoutes.js';

export function createApp() {
  const app = express();

  app.use(
    cors({
      origin: process.env.CLIENT_URL || 'http://localhost:5173',
      credentials: true,
    }),
  );
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'archgen3d-server' });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/projects', projectRoutes);
  app.use('/api/blueprints', blueprintRoutes);
  app.use('/api/admin', adminRoutes);

  return app;
}

const app = createApp();
export default app;
