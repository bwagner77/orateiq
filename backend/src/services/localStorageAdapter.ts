import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { withCorrelationId } from '../utils/logger';

// Align with server static mount at /storage (backend/storage)
const AUDIO_DIR = path.resolve(__dirname, '..', '..', 'storage', 'audio');

function ensureDirs() {
  fs.mkdirSync(AUDIO_DIR, { recursive: true });
}

export async function uploadAudio(
  file: Express.Multer.File,
  correlationId: string
): Promise<{ blobName: string; url: string; uploadedAt: Date }> {
  ensureDirs();
  const logger = withCorrelationId(correlationId);
  const ext = path.extname(file.originalname) || '.bin';
  const blobName = `speech-${Date.now()}-${crypto.randomBytes(8).toString('hex')}${ext}`;
  const fullPath = path.join(AUDIO_DIR, blobName);
  await fs.promises.writeFile(fullPath, file.buffer);
  const uploadedAt = new Date();
  const port = Number(process.env.PORT || 3000);
  const url = `http://localhost:${port}/storage/audio/${encodeURIComponent(blobName)}`;
  logger.info({ blobName, fullPath }, 'LocalStorage: audio saved');
  return { blobName, url, uploadedAt };
}

export async function generateSasUrl(
  blobName: string,
  ttlSeconds = 600,
  correlationId: string
): Promise<string> {
  ensureDirs();
  const logger = withCorrelationId(correlationId);
  const port = Number(process.env.PORT || 3000);
  const url = `http://localhost:${port}/storage/audio/${encodeURIComponent(blobName)}`;
  logger.info({ blobName, ttlSeconds }, 'LocalStorage: generating URL');
  return url;
}

export async function deleteAudio(blobName: string, correlationId: string): Promise<void> {
  ensureDirs();
  const logger = withCorrelationId(correlationId);
  const fullPath = path.join(AUDIO_DIR, blobName);
  try {
    await fs.promises.unlink(fullPath);
    logger.info({ blobName }, 'LocalStorage: audio deleted');
  } catch (err: any) {
    if (err && err.code === 'ENOENT') {
      logger.info({ blobName }, 'LocalStorage: audio not found to delete');
      return;
    }
    logger.error({ err: err?.message }, 'LocalStorage: delete failed');
    throw err;
  }
}
