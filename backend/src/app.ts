import express from 'express';
import cors from 'cors';
import healthRouter from './routes/health';
import authRouter from './routes/auth';
import speechesRouter from './routes/speeches';
import feedbackRouter from './routes/feedback';
import { correlationId } from './middleware/correlationId';
import { errorHandler } from './middleware/errorHandler';

export function createApp() {
  const app = express();
  app.use(cors());
  app.use(express.json());
  app.use(correlationId);

  // Mount health routes early
  app.use('/', healthRouter);

  // Auth routes
  app.use('/', authRouter);

  // Speeches routes
  app.use('/', speechesRouter);

  // Feedback routes
  app.use('/', feedbackRouter);

  app.use(errorHandler);

  return app;
}

export default createApp;
