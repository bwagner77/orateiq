import dotenv from 'dotenv';
import { loadEnv } from './config/env';
import { connectMongo } from './config/db';
import { baseLogger } from './utils/logger';
import { createApp } from './app';

dotenv.config();
const env = loadEnv();
const app = createApp();

connectMongo(env.MONGODB_URI)
  .then(() => {
    baseLogger.info({ uri: env.MONGODB_URI }, 'Connected to MongoDB');
    app.listen(env.PORT, () => {
      baseLogger.info({ port: env.PORT }, 'Backend API listening');
    });
  })
  .catch((err) => {
    baseLogger.error({ err }, 'Failed to connect to MongoDB');
    process.exit(1);
  });
