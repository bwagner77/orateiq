import dotenv from 'dotenv';
import pino from 'pino';
import { createApp } from './app';

dotenv.config();
const logger = pino();
const app = createApp();

const port = Number(process.env.PORT || 3000);
app.listen(port, () => {
  logger.info({ port }, 'Backend API listening');
});
