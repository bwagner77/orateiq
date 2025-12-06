import { jest } from '@jest/globals';
import * as queueService from '../../../src/services/queueService';
import * as speechProcessingService from '../../../src/services/speechProcessingService';
import { ProcessingJob as ProcessingJobModel } from '../../../src/models/ProcessingJob';

// Create a simple in-memory store to simulate Mongo operations
const jobs: any[] = [];

jest.mock('../../../src/models/ProcessingJob', () => ({
  ProcessingJob: {
      findOne: jest.fn(async (query: any) => jobs.find(j => j.speechId === query.speechId) || null),
      findById: jest.fn(async (id: string) => jobs.find(j => j._id === id) || null),
      findOneAndUpdate: jest.fn(async (query: any, update: any, opts: any) => {
        const pending = jobs
          .filter(j => j.status === 'pending' && j.attempts < 3)
          .sort((a, b) => a.enqueuedAt.getTime() - b.enqueuedAt.getTime())[0];
        if (!pending) return null;
        pending.status = 'processing';
        pending.startedAt = new Date();
        pending.updatedAt = new Date();
        pending.attempts += 1;
        return pending;
      }),
      findByIdAndUpdate: jest.fn(async (id: string, update: any) => {
        const job = jobs.find(j => j._id === id);
        if (!job) return null;
        Object.assign(job, update);
        job.updatedAt = new Date();
        return { ...job };
      }),
      deleteOne: jest.fn(async (query: any) => {
        const idx = jobs.findIndex(j => j._id === query._id || j.speechId === query.speechId);
        if (idx >= 0) jobs.splice(idx, 1);
        return { acknowledged: true, deletedCount: 1 };
      }),
      create: jest.fn(async (doc: any) => {
        const _id = `${doc.speechId}-${Date.now()}`;
        const record: any = { _id, attempts: 0, status: 'pending', updatedAt: new Date(), enqueuedAt: new Date(), ...doc };
        record.set = (updates: any) => { Object.assign(record, updates); };
        record.save = async () => { /* no-op for in-memory */ };
        jobs.push(record);
        return record;
      })
  }
}));

jest.mock('../../../src/services/speechProcessingService', () => ({
  processSpeech: jest.fn(async () => {})
}));

describe('processingWorker integration', () => {
  beforeEach(() => {
    jobs.length = 0;
  });

  test('FIFO claim and attempts increment', async () => {
    // enqueue oldest first
    await ProcessingJobModel.create({ speechId: 's1', userId: 'u1', correlationId: 'c1' });
    await new Promise(res => setTimeout(res, 5));
    await ProcessingJobModel.create({ speechId: 's2', userId: 'u1', correlationId: 'c2' });

    const first = await queueService.claimNextJob();
    expect(first?.speechId).toBe('s1');
    expect(first?.attempts).toBe(1);

    const second = await queueService.claimNextJob();
    expect(second?.speechId).toBe('s2');
    expect(second?.attempts).toBe(1);
  });

  test('atomic claim prevents double-claim across concurrent workers', async () => {
    await ProcessingJobModel.create({ speechId: 's3', userId: 'u1', correlationId: 'c3' });

    const [w1, w2] = await Promise.all([
      queueService.claimNextJob(),
      queueService.claimNextJob()
    ]);

    const claimed = [w1, w2].filter(Boolean);
    expect(claimed).toHaveLength(1);
    expect(claimed[0]?.speechId).toBe('s3');
  });

  test('worker marks job complete on success', async () => {
    await ProcessingJobModel.create({ speechId: 's4', userId: 'u1', correlationId: 'c4' });
    const job = await queueService.claimNextJob();
    expect(job).toBeTruthy();

    await queueService.completeJob(String((job as any)!._id), String((job as any)!.correlationId));

    const updated = jobs.find(j => j._id === job!._id);
    expect(updated.status).toBe('complete');
    expect(updated.completedAt).toBeDefined();
  });

  test('worker handles error and marks failed after 3 attempts', async () => {
    await ProcessingJobModel.create({ speechId: 's5', userId: 'u1', correlationId: 'c5' });

    // Simulate three failed claims leading to failed
    for (let i = 0; i < 3; i++) {
      const job = await queueService.claimNextJob();
      expect(job).toBeTruthy();
      await queueService.failJob(String((job as any)!._id), new Error('boom'), String((job as any)!.correlationId));
    }

    const updated = jobs.find(j => j.speechId === 's5');
    expect(updated.status).toBe('failed');
    expect(updated.lastError?.message).toBe('boom');
  });

  test('retry path sets pending when attempts < 3', async () => {
    await ProcessingJobModel.create({ speechId: 's6', userId: 'u1', correlationId: 'c6' });
    const job = await queueService.claimNextJob();
    expect(job).toBeTruthy();

    await queueService.failJob(String((job as any)!._id), new Error('temporary'), String((job as any)!.correlationId));
    const updated = jobs.find(j => j._id === job!._id);
    expect(updated.status).toBe('pending');
    expect(updated.attempts).toBe(1);
  });
});
