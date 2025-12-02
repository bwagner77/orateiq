import { Router, Request, Response } from 'express';
import { authenticate } from '../middleware/authenticate';
import { correlationId as correlationIdMw } from '../middleware/correlationId';
import { withCorrelationId } from '../utils/logger';
import { Speech } from '../models/Speech';
import { AIFeedback } from '../models/AIFeedback';

const router = Router();

// GET /api/speeches/:speechId/feedback
// Authorization: speech must exist, not deleted, owned by requester.
// Response:
// 200 { correlationId, feedback: {...} } when feedback ready
// 200 { correlationId, feedback: null, message: 'Feedback not ready yet' } when not generated
// 404 Speech not found
// 403 Forbidden (not owner)
router.get('/api/speeches/:speechId/feedback', correlationIdMw, authenticate, async (req: Request, res: Response) => {
  const cid = (req as any).correlationId as string;
  const logger = withCorrelationId(cid);
  try {
    const speechId = req.params.speechId;
    const speech = await Speech.findOne({ id: speechId, isDeleted: false } as any);
    if (!speech) {
      return res.status(404).json({ error: { message: 'Speech not found' }, correlationId: cid });
    }
    const user = (req as any).user;
    if (!user || speech.userId !== user.userId) {
      return res.status(403).json({ error: { message: 'Forbidden' }, correlationId: cid });
    }

    // Try inline first then fallback to persisted AIFeedback document.
    let aiFeedback = (speech as any).aiFeedback || null;
    if (!aiFeedback) {
      const q: any = await AIFeedback.findOne({ speechId: speech.id });
      const doc = q && typeof q.lean === 'function' ? await q.lean() : q;
      aiFeedback = doc || null;
    }
    if (!aiFeedback) {
      logger.info({ speechId }, 'Feedback not ready');
      return res.status(200).json({ correlationId: cid, feedback: null, message: 'Feedback not ready yet' });
    }
    logger.info({ speechId }, 'Feedback fetched');
    return res.status(200).json({ correlationId: cid, feedback: aiFeedback });
  } catch (err: any) {
    const status = err.statusCode || 500;
    const message = err.message || 'Internal Server Error';
    return res.status(status).json({ error: { message }, correlationId: cid });
  }
});

export default router;