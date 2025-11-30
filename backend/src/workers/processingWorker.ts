import 'dotenv/config';
import { loadEnv } from '../config/env';
import { connectMongo } from '../config/db';
import { withCorrelationId } from '../utils/logger';
import { claimNextJob, completeJob, failJob } from '../services/queueService';
import { processSpeech } from '../services/speechProcessingService';

let running = true;
let processing = false;

async function delay(ms: number) {
  return new Promise((res) => setTimeout(res, ms));
}

export async function startWorker() {
  const env = loadEnv();
  const logger = withCorrelationId();
  await connectMongo(env.MONGODB_URI);
  logger.info({ nodeEnv: env.NODE_ENV }, 'Worker connected to Mongo');

  const pollInterval = Number(process.env.WORKER_POLL_INTERVAL_MS || 1000);

  while (running) {
    try {
      const job = await claimNextJob();
      if (!job) {
        await delay(pollInterval);
        continue;
      }

      const cid = (job as any).correlationId as string | undefined;
      const jlog = withCorrelationId(cid);
      processing = true;
      jlog.info({ jobId: (job as any)._id, speechId: (job as any).speechId, attempt: (job as any).attempts }, 'Worker: job claimed');

      try {
        await processSpeech((job as any).speechId, cid || '');
        await completeJob((job as any)._id, cid || '');
        jlog.info({ jobId: (job as any)._id }, 'Worker: job completed');
      } catch (err: any) {
        jlog.error({ jobId: (job as any)._id, errorMessage: err?.message }, 'Worker: job failed');
        await failJob((job as any)._id, err, cid || '');
      } finally {
        processing = false;
      }
    } catch (loopErr: any) {
      const l = withCorrelationId();
      l.error({ err: loopErr?.message }, 'Worker loop error');
      await delay(pollInterval);
    }
  }

  logger.info({}, 'Worker stopped');
}

function setupSignals() {
  const stop = (signal: string) => {
    const l = withCorrelationId();
    l.info({ signal }, 'Worker received shutdown signal');
    running = false;
    const check = setInterval(() => {
      if (!processing) {
        clearInterval(check);
        process.exit(0);
      }
    }, 200);
  };
  process.on('SIGINT', () => stop('SIGINT'));
  process.on('SIGTERM', () => stop('SIGTERM'));
}

if (require.main === module) {
  setupSignals();
  startWorker().catch((e) => {
    const l = withCorrelationId();
    l.error({ err: e?.message }, 'Worker failed to start');
    process.exit(1);
  });
}
