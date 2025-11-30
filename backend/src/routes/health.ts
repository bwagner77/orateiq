import { Router } from 'express';

const router = Router();

router.get('/health', (_req, res) => {
  res.status(200).json({ status: 'ok', time: new Date().toISOString() });
});

router.get('/ready', (_req, res) => {
  const requiredEnv = ['MONGODB_URI', 'JWT_SECRET'];
  const envOk = requiredEnv.every((k) => !!process.env[k]);
  const strict = String(process.env.READINESS_CHECK_STRICT || 'false') === 'true';

  const checks: any = {
    db: envOk, // placeholder until DB is wired
    adapters: {
      storage: !strict || !!process.env.AZURE_STORAGE_CONNECTION_STRING,
      transcription: !strict || (!!process.env.AZURE_STT_KEY && !!process.env.AZURE_STT_REGION)
    }
  };

  const ready = envOk && (!strict || (checks.adapters.storage && checks.adapters.transcription));
  if (!ready) {
    return res.status(503).json({ ready: false, checks, message: 'Not ready' });
  }
  res.status(200).json({ ready: true, checks });
});

export default router;
