import { Router, Request, Response } from 'express';
import multer from 'multer';
import { authenticate } from '../middleware/authenticate';
import { correlationId as correlationIdMw } from '../middleware/correlationId';
import { withCorrelationId } from '../utils/logger';
import { uploadAudio, deleteAudio } from '../services/azureStorageService';
import { Speech } from '../models/Speech';
import { enqueue } from '../services/queueService';

const upload = multer({ storage: multer.memoryStorage() });
const router = Router();

const MIME_WHITELIST = new Set(['audio/mpeg', 'audio/wav', 'audio/webm', 'audio/x-m4a', 'audio/m4a']);
const MAX_BYTES = 104857600; // 100MB

router.post('/api/speeches/upload', correlationIdMw, authenticate, upload.single('file'), async (req: Request, res: Response) => {
  const cid = (req as any).correlationId as string;
  const logger = withCorrelationId(cid);
  try {
    const file = (req as any).file as Express.Multer.File | undefined;
    const { title, mode } = req.body;

    if (!file) {
      return res.status(400).json({ error: { message: 'Audio file required' }, correlationId: cid });
    }
    if (!MIME_WHITELIST.has(file.mimetype)) {
      return res.status(400).json({ error: { message: 'Unsupported audio format' }, correlationId: cid });
    }
    if (file.size > MAX_BYTES) {
      return res.status(400).json({ error: { message: 'File size exceeds 100MB limit' }, correlationId: cid });
    }
    if (!title || typeof title !== 'string' || title.trim().length === 0 || title.length > 200) {
      return res.status(400).json({ error: { message: 'Title required and must be <= 200 characters' }, correlationId: cid });
    }
    if (mode && !['practice', 'evaluation'].includes(mode)) {
      return res.status(400).json({ error: { message: 'Invalid mode' }, correlationId: cid });
    }

    const user = (req as any).user;
    if (!user || !user.userId) {
      return res.status(401).json({ error: { message: 'Unauthorized' }, correlationId: cid });
    }

    const uploadResult = await uploadAudio(file, cid);

    const speechId = `sp-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    const audioMetadata = {
      filePath: uploadResult.blobName,
      format: file.mimetype.toUpperCase().includes('MPEG') ? 'MP3' : file.mimetype.toUpperCase().includes('WAV') ? 'WAV' : file.mimetype.toUpperCase().includes('WEBM') ? 'WEBM' : 'M4A',
      fileSize: file.size,
      duration: 10, // Placeholder for now; duration extraction can be added later
      sampleRate: null,
      uploadedAt: uploadResult.uploadedAt,
    };

    try {
      const speech = await Speech.create({
        id: speechId,
        userId: user.userId,
        title,
        description: req.body.description || null,
        recordDate: new Date(),
        status: 'uploaded',
        audioMetadata,
        transcript: null,
        speechAnalysis: null,
        isDeleted: false,
        lastStageTimestamps: { uploaded: new Date() },
        createdAt: new Date(),
        updatedAt: new Date(),
      } as any);

      await enqueue(speechId, user.userId, cid);

      logger.info({ speechId, userId: user.userId, blobName: uploadResult.blobName }, 'Speech uploaded and enqueued');
      return res.status(201).json({
        correlationId: cid,
        speech: {
          id: speech.id,
          userId: speech.userId,
          title: speech.title,
          description: speech.description,
          recordDate: speech.recordDate,
          status: speech.status,
          audioMetadata: speech.audioMetadata,
          lastStageTimestamps: speech.lastStageTimestamps,
          createdAt: speech.createdAt,
          updatedAt: speech.updatedAt,
        },
        message: 'Speech uploaded successfully and queued for processing',
      });
    } catch (err: any) {
      // rollback blob if DB save fails
      logger.error({ err: err?.message }, 'Failed to create Speech; rolling back blob');
      try { await deleteAudio(uploadResult.blobName, cid); } catch (delErr: any) { logger.error({ err: delErr?.message }, 'Rollback delete failed'); }
      throw err;
    }
  } catch (err: any) {
    const status = err.statusCode || 500;
    const message = err.message || 'Internal Server Error';
    return res.status(status).json({ error: { message }, correlationId: cid });
  }
});

export default router;
