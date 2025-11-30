import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import express from 'express';
import { loadEnv } from './config/env';
import { connectMongo } from './config/db';
import { baseLogger } from './utils/logger';
import { createApp } from './app';
import { findAndResetStuckJobs } from './jobs/recoveryJob';

dotenv.config();
const env = loadEnv();
const app = createApp();

// Serve local storage for validation mode
try {
  const storageRoot = path.resolve(__dirname, '..', 'storage');
  const audioDir = path.join(storageRoot, 'audio');
  fs.mkdirSync(audioDir, { recursive: true });
  app.use('/storage', express.static(storageRoot));
  baseLogger.info({ storageRoot }, 'Static storage mounted at /storage');
} catch (e) {
  baseLogger.warn({ err: (e as any)?.message }, 'Failed to prepare static storage directory');
}

connectMongo(env.MONGODB_URI)
  .then(() => {
    baseLogger.info({ uri: env.MONGODB_URI }, 'Connected to MongoDB');
    if (process.env.NODE_ENV !== 'test') {
      app.listen(env.PORT, () => {
        baseLogger.info({ port: env.PORT }, 'Backend API listening');

        // Schedule recovery job for stuck processing jobs
        const intervalMs = Number(process.env.RECOVERY_JOB_INTERVAL_MS || 300000);
        const thresholdMin = Number(process.env.STUCK_JOB_THRESHOLD_MINUTES || 15);
        baseLogger.info({ intervalMs, thresholdMin }, 'Scheduling recovery job');
        setInterval(() => {
          const correlationId = `recovery-${Date.now()}`;
          baseLogger.info({ correlationId }, 'Recovery job starting');
          findAndResetStuckJobs(thresholdMin, correlationId)
            .then((count) => {
              baseLogger.info({ correlationId, count }, 'Recovery job complete');
            })
            .catch((err) => {
              baseLogger.error({ correlationId, err: err?.message }, 'Recovery job error');
            });
        }, intervalMs);
      });
    }
  })
  .catch((err) => {
    baseLogger.error({ err }, 'Failed to connect to MongoDB');
    process.exit(1);
  });
