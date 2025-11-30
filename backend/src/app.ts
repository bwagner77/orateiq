import express from 'express';
import cors from 'cors';
import healthRouter from './routes/health';

export function createApp() {
  const app = express();
  app.use(cors());
  app.use(express.json());

  // Mount health routes early
  app.use('/', healthRouter);

  return app;
}

export default createApp;
