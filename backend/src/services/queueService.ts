import { ProcessingJob } from '../models/ProcessingJob';
import { withCorrelationId } from '../utils/logger';

export type QueueJobStatus = 'pending' | 'processing' | 'complete' | 'failed';

export async function enqueue(speechId: string, userId: string, correlationId: string) {
  const logger = withCorrelationId(correlationId);
  try {
    const existing = await ProcessingJob.findOne({ speechId, status: { $in: ['pending', 'processing'] } });
    if (existing) {
      logger.warn({ speechId, existingJobId: existing._id }, 'Job already exists');
      return existing;
    }
    const job = await ProcessingJob.create({
      speechId,
      userId,
      correlationId,
      status: 'pending',
      attempts: 0,
      enqueuedAt: new Date(),
      updatedAt: new Date(),
    } as any);
    logger.info({ jobId: job._id, speechId, userId }, 'Job enqueued');
    return job;
  } catch (err: any) {
    logger.error({ speechId, err: err?.message }, 'enqueue failed');
    throw err;
  }
}

export async function claimNextJob(correlationId?: string) {
  const logger = withCorrelationId(correlationId);
  try {
    const now = new Date();
    const leaseMs = 15 * 60 * 1000; // 15 minutes lease
    const job = await ProcessingJob.findOneAndUpdate(
      { status: 'pending', attempts: { $lt: 3 } },
      {
        $set: { status: 'processing', startedAt: now, updatedAt: now, leaseExpiresAt: new Date(now.getTime() + leaseMs) },
        $inc: { attempts: 1 },
      },
      { sort: { enqueuedAt: 1 }, new: true }
    );

    if (job) {
      const waitTime = now.getTime() - job.enqueuedAt.getTime();
      logger.info({ jobId: job._id, speechId: job.speechId, attempt: job.attempts, waitTime }, 'Worker claimed job');
    }
    return job;
  } catch (err: any) {
    logger.error({ err: err?.message }, 'claimNextJob failed');
    throw err;
  }
}

export async function completeJob(jobId: string, correlationId?: string) {
  const logger = withCorrelationId(correlationId);
  try {
    await ProcessingJob.findByIdAndUpdate(jobId, { status: 'complete', completedAt: new Date(), updatedAt: new Date() });
    logger.info({ jobId }, 'Job completed');
  } catch (err: any) {
    logger.error({ jobId, err: err?.message }, 'completeJob failed');
    throw err;
  }
}

export async function failJob(jobId: string, error: Error, correlationId?: string) {
  const logger = withCorrelationId(correlationId);
  try {
    const job = await ProcessingJob.findById(jobId);
    if (!job) throw new Error('Job not found');

    job.lastError = { message: error.message, stack: error.stack, timestamp: new Date() } as any;
    if (job.attempts >= 3) {
      job.status = 'failed';
      logger.error({ jobId, attempts: job.attempts, errorMessage: error.message }, 'Job permanently failed');
    } else {
      job.status = 'pending';
      job.set({ startedAt: undefined, leaseExpiresAt: undefined });
      logger.warn({ jobId, attempt: job.attempts, errorMessage: error.message }, 'Job retry scheduled');
    }
    job.updatedAt = new Date();
    await job.save();
  } catch (err: any) {
    logger.error({ jobId, err: err?.message }, 'failJob failed');
    throw err;
  }
}

export async function findStuckJobs(staleThresholdMinutes = 15) {
  const logger = withCorrelationId();
  try {
    const now = new Date();
    const staleTime = new Date(now.getTime() - staleThresholdMinutes * 60 * 1000);
    const jobs = await ProcessingJob.find({ status: 'processing', leaseExpiresAt: { $lt: now }, updatedAt: { $lt: staleTime }, attempts: { $lt: 3 } });
    logger.info({ count: jobs.length }, 'Found stuck jobs');
    return jobs;
  } catch (err: any) {
    logger.error({ err: err?.message }, 'findStuckJobs failed');
    throw err;
  }
}

export async function resetJob(jobId: string, correlationId?: string) {
  const logger = withCorrelationId(correlationId);
  try {
    await ProcessingJob.findByIdAndUpdate(
      jobId,
      { status: 'pending', updatedAt: new Date() , $unset: { startedAt: "", leaseExpiresAt: "" } }
    );
    logger.info({ jobId }, 'Job reset to pending');
  } catch (err: any) {
    logger.error({ jobId, err: err?.message }, 'resetJob failed');
    throw err;
  }
}
