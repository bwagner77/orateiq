import { Router, Request, Response } from 'express';
import multer from 'multer';
import { authenticate } from '../middleware/authenticate';
import { correlationId as correlationIdMw } from '../middleware/correlationId';
import { withCorrelationId } from '../utils/logger';
import { uploadAudio, deleteAudio, generateSasUrl } from '../services/azureStorageService';
import { Speech } from '../models/Speech';
import { enqueue } from '../services/queueService';
import { ProcessingJob } from '../models/ProcessingJob';
import { validate, isRequiredString, isOptionalString } from '../middleware/validateRequest';

const upload = multer({ storage: multer.memoryStorage() });
const router = Router();

const MIME_WHITELIST = new Set(['audio/mpeg', 'audio/wav', 'audio/webm', 'audio/x-m4a', 'audio/m4a']);
const MAX_BYTES = 104857600; // 100MB

router.post(
  '/api/speeches/upload',
  correlationIdMw,
  authenticate,
  upload.single('file'),
  validate([
    { field: 'title', check: isRequiredString(200), message: 'Title required (1-200 chars)' },
    { field: 'description', check: isOptionalString(1000), message: 'Description must be <=1000 chars' },
  ]),
  async (req: Request, res: Response) => {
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
    // title validated by middleware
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
  }
);

// GET /api/speeches/:id — full document with ownership checks
router.get('/api/speeches/:id', correlationIdMw, authenticate, async (req: Request, res: Response) => {
  const cid = (req as any).correlationId as string;
  const logger = withCorrelationId(cid);
  try {
    const speech = await Speech.findOne({ id: req.params.id, isDeleted: false } as any);
    if (!speech) {
      return res.status(404).json({ error: { message: 'Speech not found' }, correlationId: cid });
    }
    const user = (req as any).user;
    if (!user || speech.userId !== user.userId) {
      return res.status(403).json({ error: { message: 'Forbidden' }, correlationId: cid });
    }
    // Optionally include short-lived audio URL for convenience in UI playback
    let audioUrl: string | null = null;
    let audioUrlExpiresAt: string | null = null;
    try {
      const audioMeta = (speech as any).audioMetadata;
      if (audioMeta && audioMeta.filePath) {
        const ttlSeconds = 600;
        audioUrl = await generateSasUrl(audioMeta.filePath, ttlSeconds, cid);
        audioUrlExpiresAt = new Date(Date.now() + ttlSeconds * 1000).toISOString();
      }
    } catch (e) {
      // If URL generation fails, continue returning the speech without audioUrl
      logger.warn({ err: (e as any)?.message }, 'Failed to generate audio URL for speech detail');
    }

    const speechOut: any = typeof (speech as any).toObject === 'function' ? (speech as any).toObject() : (speech as any);
    speechOut.audioUrl = audioUrl;
    speechOut.audioUrlExpiresAt = audioUrlExpiresAt;

    logger.info({ speechId: speech.id, userId: user.userId }, 'Fetched speech');
    return res.status(200).json({ correlationId: cid, speech: speechOut });
  } catch (err: any) {
    const status = err.statusCode || 500;
    const message = err.message || 'Internal Server Error';
    return res.status(status).json({ error: { message }, correlationId: cid });
  }
});

// GET /api/speeches/:id/status — lightweight status, includes job state
router.get('/api/speeches/:id/status', correlationIdMw, authenticate, async (req: Request, res: Response) => {
  const cid = (req as any).correlationId as string;
  const logger = withCorrelationId(cid);
  try {
    let speech: any = null;
    try {
      speech = await Speech.findOne({ id: req.params.id, isDeleted: false } as any);
    } catch (e) {
      // Treat lookup errors as not found to avoid leaking internal errors
      return res.status(404).json({ error: { message: 'Speech not found' }, correlationId: cid });
    }
    if (!speech) {
      return res.status(404).json({ error: { message: 'Speech not found' }, correlationId: cid });
    }
    const user = (req as any).user;
    if (!user || speech.userId !== user.userId) {
      return res.status(403).json({ error: { message: 'Forbidden' }, correlationId: cid });
    }
    let job: any = null;
    try {
      job = await ProcessingJob.findOne({ speechId: speech.id } as any).select('status lastError attempts');
    } catch (e) {
      // ignore job lookup errors for status endpoint
    }
    const payload: any = {
      correlationId: cid,
      id: (speech as any).id,
      status: (speech as any).status,
      lastStageTimestamps: (speech as any).lastStageTimestamps,
      updatedAt: (speech as any).updatedAt,
    };
    if (job) {
      payload.progress = { jobStatus: (job as any).status, attempts: (job as any).attempts };
      if ((job as any).lastError) payload.error = (job as any).lastError?.message || null;
    }
    logger.info({ speechId: speech.id, userId: user.userId }, 'Fetched speech status');
    return res.status(200).json(payload);
  } catch (err: any) {
    const status = err.statusCode || 500;
    const message = err.message || 'Internal Server Error';
    return res.status(status).json({ error: { message }, correlationId: cid });
  }
});

// GET /api/speeches/:id/audio-url — SAS URL with TTL validation
router.get('/api/speeches/:id/audio-url', correlationIdMw, authenticate, async (req: Request, res: Response) => {
  const cid = (req as any).correlationId as string;
  const logger = withCorrelationId(cid);
  try {
    const ttlParam = req.query.ttlSeconds as string | undefined;
    let ttlSeconds = ttlParam ? parseInt(ttlParam, 10) : 600;
    if (Number.isNaN(ttlSeconds)) ttlSeconds = 600;
    // Validate range 300-900, cap at 3600
    if (ttlSeconds < 300 || ttlSeconds > 3600) {
      return res.status(400).json({ error: { message: 'ttlSeconds must be between 300 and 3600' }, correlationId: cid });
    }
    // Clamp to 900 max preferred range
    if (ttlSeconds > 900) ttlSeconds = 900;

    const speech = await Speech.findOne({ id: req.params.id, isDeleted: false } as any).select('id userId audioMetadata');
    if (!speech) {
      return res.status(404).json({ error: { message: 'Speech not found' }, correlationId: cid });
    }
    const user = (req as any).user;
    if (!user || speech.userId !== user.userId) {
      return res.status(403).json({ error: { message: 'Forbidden' }, correlationId: cid });
    }
    const audioMeta = (speech as any).audioMetadata;
    if (!audioMeta || !audioMeta.filePath) {
      return res.status(404).json({ error: { message: 'Audio not available' }, correlationId: cid });
    }
    const url = await generateSasUrl(audioMeta.filePath, ttlSeconds, cid);
    const expiresAt = new Date(Date.now() + ttlSeconds * 1000).toISOString();
    logger.info({ speechId: speech.id, userId: user.userId, ttlSeconds }, 'Generated audio SAS URL');
    res.set('Cache-Control', 'no-store');
    return res.status(200).json({ correlationId: cid, url, expiresAt, ttlSeconds });
  } catch (err: any) {
    const status = err.statusCode || 500;
    const message = err.message || 'Internal Server Error';
    return res.status(status).json({ error: { message }, correlationId: cid });
  }
});

export default router;

// PATCH /api/speeches/:id — update title/description
router.patch('/api/speeches/:id', correlationIdMw, authenticate, async (req: Request, res: Response) => {
  const cid = (req as any).correlationId as string;
  const logger = withCorrelationId(cid);
  try {
    const user = (req as any).user;
    const { title, description } = req.body as any;
    const speech = await Speech.findOne({ id: req.params.id, isDeleted: false } as any);
    if (!speech) return res.status(404).json({ error: { message: 'Speech not found' }, correlationId: cid });
    if (!user || speech.userId !== user.userId) return res.status(403).json({ error: { message: 'Forbidden' }, correlationId: cid });

    if (title !== undefined) {
      if (typeof title !== 'string' || title.trim().length === 0 || title.length > 200) {
        return res.status(400).json({ error: { message: 'Title must be 1-200 characters' }, correlationId: cid });
      }
      (speech as any).title = title;
    }
    if (description !== undefined) {
      if (description !== null && (typeof description !== 'string' || description.length > 1000)) {
        return res.status(400).json({ error: { message: 'Description must be <= 1000 characters' }, correlationId: cid });
      }
      (speech as any).description = description;
    }
    (speech as any).updatedAt = new Date();
    await speech.save();
    logger.info({ speechId: speech.id }, 'Speech updated');
    return res.status(200).json({ correlationId: cid, speech });
  } catch (err: any) {
    const status = err.statusCode || 500;
    const message = err.message || 'Internal Server Error';
    return res.status(status).json({ error: { message }, correlationId: cid });
  }
});

// POST /api/speeches/:id/restore — restore a soft-deleted speech if within retention window
router.post('/api/speeches/:id/restore', correlationIdMw, authenticate, async (req: Request, res: Response) => {
  const cid = (req as any).correlationId as string;
  const logger = withCorrelationId(cid);
  try {
    const user = (req as any).user;
    const speech = await Speech.findOne({ id: req.params.id } as any);
    if (!speech) return res.status(404).json({ error: { message: 'Speech not found' }, correlationId: cid });
    if (!user || speech.userId !== user.userId) return res.status(403).json({ error: { message: 'Forbidden' }, correlationId: cid });
    if (!(speech as any).isDeleted) return res.status(400).json({ error: { message: 'Speech is not deleted' }, correlationId: cid });
    const retainedUntil = (speech as any).retainedUntil as Date | undefined;
    if (retainedUntil && retainedUntil.getTime() < Date.now()) {
      return res.status(400).json({ error: { message: 'Retention window expired; cannot restore' }, correlationId: cid });
    }
    (speech as any).isDeleted = false;
    (speech as any).deletedAt = undefined;
    (speech as any).retainedUntil = undefined;
    (speech as any).updatedAt = new Date();
    await speech.save();
    logger.info({ speechId: speech.id }, 'Speech restored');
    return res.status(200).json({ correlationId: cid, speech });
  } catch (err: any) {
    const status = err.statusCode || 500;
    const message = err.message || 'Internal Server Error';
    return res.status(status).json({ error: { message }, correlationId: cid });
  }
});

// POST /api/speeches/:id/retry — enqueue processing again if failed or job absent
router.post('/api/speeches/:id/retry', correlationIdMw, authenticate, async (req: Request, res: Response) => {
  const cid = (req as any).correlationId as string;
  const logger = withCorrelationId(cid);
  try {
    const user = (req as any).user;
    const speech = await Speech.findOne({ id: req.params.id, isDeleted: false } as any);
    if (!speech) return res.status(404).json({ error: { message: 'Speech not found' }, correlationId: cid });
    if (!user || speech.userId !== user.userId) return res.status(403).json({ error: { message: 'Forbidden' }, correlationId: cid });

    // Only allow retry if status failed OR still uploaded (never processed) OR processing error captured
    const status = (speech as any).status;
    if (!['failed', 'uploaded'].includes(status)) {
      return res.status(400).json({ error: { message: 'Retry allowed only for failed or uploaded speeches' }, correlationId: cid });
    }

    // Reset status to uploaded and clear lastAttempt for new processing
    (speech as any).status = 'uploaded';
    (speech as any).lastAttempt = undefined;
    (speech as any).updatedAt = new Date();
    (speech as any).lastStageTimestamps = { ...(speech as any).lastStageTimestamps, uploaded: new Date() };
    await speech.save();

    await enqueue((speech as any).id, (speech as any).userId, cid);
    logger.info({ speechId: speech.id }, 'Speech re-enqueued for processing');
    return res.status(200).json({ correlationId: cid, message: 'Speech re-queued for processing' });
  } catch (err: any) {
    const status = err.statusCode || 500;
    const message = err.message || 'Internal Server Error';
    return res.status(status).json({ error: { message }, correlationId: cid });
  }
});

// DELETE /api/speeches/:id — soft delete by default; permanent if query permanent=true
router.delete('/api/speeches/:id', correlationIdMw, authenticate, async (req: Request, res: Response) => {
  const cid = (req as any).correlationId as string;
  const logger = withCorrelationId(cid);
  try {
    const user = (req as any).user;
    const permanent = String(req.query.permanent || 'false') === 'true';
    const speech = await Speech.findOne({ id: req.params.id } as any);
    if (!speech) return res.status(404).json({ error: { message: 'Speech not found' }, correlationId: cid });
    if (!user || speech.userId !== user.userId) return res.status(403).json({ error: { message: 'Forbidden' }, correlationId: cid });

    if (!permanent) {
      (speech as any).isDeleted = true;
      (speech as any).deletedAt = new Date();
      const retentionDays = 30;
      (speech as any).retainedUntil = new Date(Date.now() + retentionDays * 24 * 60 * 60 * 1000);
      (speech as any).updatedAt = new Date();
      await speech.save();
      logger.info({ speechId: speech.id }, 'Speech soft-deleted');
      return res.status(200).json({ correlationId: cid, message: 'Speech marked for deletion' });
    }

    // Permanent delete: delete blob (if any), delete job, then delete speech
    try {
      if ((speech as any).audioMetadata?.filePath) {
        await deleteAudio((speech as any).audioMetadata.filePath, cid);
      }
    } catch (delErr: any) {
      logger.error({ err: delErr?.message }, 'Blob delete failed during permanent delete');
    }

    try { await ProcessingJob.deleteOne({ speechId: (speech as any).id } as any); } catch (e) { /* ignore */ }
    await Speech.deleteOne({ id: (speech as any).id } as any);
    logger.info({ speechId: (speech as any).id }, 'Speech permanently deleted');
    return res.status(200).json({ correlationId: cid, message: 'Speech permanently deleted' });
  } catch (err: any) {
    const status = err.statusCode || 500;
    const message = err.message || 'Internal Server Error';
    return res.status(status).json({ error: { message }, correlationId: cid });
  }
});

// GET /api/speeches — list with pagination and optional filters
router.get('/api/speeches', correlationIdMw, authenticate, async (req: Request, res: Response) => {
  const cid = (req as any).correlationId as string;
  const logger = withCorrelationId(cid);
  try {
    const user = (req as any).user;
    const page = Math.max(1, parseInt(String(req.query.page || '1'), 10));
    const limit = Math.max(1, Math.min(100, parseInt(String(req.query.limit || '20'), 10)));
    const status = req.query.status as string | undefined;
    const mode = req.query.mode as string | undefined;
    const includeDeleted = String(req.query.includeDeleted || 'false') === 'true';

    const filter: any = { userId: user.userId };
    if (!includeDeleted) filter.isDeleted = false;
    if (status && typeof status === 'string') filter.status = status;
    if (mode && (mode === 'practice' || mode === 'evaluation')) filter.mode = mode;

    const skip = (page - 1) * limit;
    const [speeches, total] = await Promise.all([
      Speech.find(filter as any)
        .sort({ createdAt: -1 } as any)
        .skip(skip)
        .limit(limit)
        .select('-transcript.text' as any),
      Speech.countDocuments(filter as any),
    ]);

    logger.info({ count: speeches.length, page, limit }, 'List speeches');
    return res.status(200).json({
      correlationId: cid,
      speeches,
      pagination: { page, limit, totalCount: total, totalPages: Math.ceil(total / limit) },
    });
  } catch (err: any) {
    const status = err.statusCode || 500;
    const message = err.message || 'Internal Server Error';
    return res.status(status).json({ error: { message }, correlationId: cid });
  }
});
