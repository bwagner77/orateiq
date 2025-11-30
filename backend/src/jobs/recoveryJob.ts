import { withCorrelationId } from '../utils/logger';
import { findStuckJobs, resetJob } from '../services/queueService';

export async function findAndResetStuckJobs(
  staleThresholdMinutes = 15,
  correlationId?: string
): Promise<number> {
  const logger = withCorrelationId(correlationId);
  const stuck = await findStuckJobs(staleThresholdMinutes);
  if (!stuck.length) {
    logger.info({ count: 0, staleThresholdMinutes }, 'Recovery: no stuck jobs');
    return 0;
  }
  let success = 0;
  for (const job of stuck) {
    try {
      await resetJob((job as any)._id.toString(), correlationId);
      success += 1;
    } catch (err: any) {
      logger.error({ jobId: (job as any)._id, err: err?.message }, 'Recovery: reset failed');
    }
  }
  logger.info({ count: success, staleThresholdMinutes }, 'Recovery: jobs reset');
  return success;
}
