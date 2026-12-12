import cors from 'cors';
import express from 'express';
import authRoutes from './routes/authRoutes.js';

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

  return app;
}

const app = createApp();
export default app;
