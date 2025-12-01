import { enqueue, claimNextJob, completeJob, failJob, findStuckJobs, resetJob } from '../../../../backend/src/services/queueService';

jest.mock('../../../../backend/src/models/ProcessingJob', () => {
  const findOne = jest.fn();
  const create = jest.fn();
  const findOneAndUpdate = jest.fn();
  const findByIdAndUpdate = jest.fn();
  const findById = jest.fn();
  const find = jest.fn();
  return {
    ProcessingJob: {
      findOne,
      create,
      findOneAndUpdate,
      findByIdAndUpdate,
      findById,
      find,
      __mocks: { findOne, create, findOneAndUpdate, findByIdAndUpdate, findById, find }
    }
  };
});

jest.mock('../../../../backend/src/utils/logger', () => ({
  withCorrelationId: () => ({ info: jest.fn(), warn: jest.fn(), error: jest.fn() })
}));

const { ProcessingJob } = require('../../../../backend/src/models/ProcessingJob');

describe('QueueService', () => {
  const cid = 'corr-123';

  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('enqueue creates new job when none exists', async () => {
    ProcessingJob.__mocks.findOne.mockResolvedValue(null);
    const fakeJob = { _id: 'job1', speechId: 'sp1', userId: 'u1', status: 'pending', attempts: 0, enqueuedAt: new Date(), updatedAt: new Date() };
    ProcessingJob.__mocks.create.mockResolvedValue(fakeJob);

    const res = await enqueue('sp1', 'u1', cid);
    expect(res).toBe(fakeJob);
    expect(ProcessingJob.__mocks.findOne).toHaveBeenCalledWith({ speechId: 'sp1', status: { $in: ['pending', 'processing'] } });
    expect(ProcessingJob.__mocks.create).toHaveBeenCalled();
  });

  test('enqueue returns existing pending/processing job (idempotent)', async () => {
    const existing = { _id: 'job-existing', speechId: 'sp1', status: 'pending' };
    ProcessingJob.__mocks.findOne.mockResolvedValue(existing);

    const res = await enqueue('sp1', 'u1', cid);
    expect(res).toBe(existing);
    expect(ProcessingJob.__mocks.create).not.toHaveBeenCalled();
  });

  test('claimNextJob updates oldest pending and increments attempts', async () => {
    const now = new Date();
    const claimed = { _id: 'job2', speechId: 'sp2', attempts: 1, enqueuedAt: new Date(now.getTime() - 1000) };
    ProcessingJob.__mocks.findOneAndUpdate.mockResolvedValue(claimed);

    const res = await claimNextJob(cid);
    expect(res).toBe(claimed);
    const [query, update, opts] = ProcessingJob.__mocks.findOneAndUpdate.mock.calls[0];
    expect(query).toEqual({ status: 'pending', attempts: { $lt: 3 } });
    expect(update.$inc).toEqual({ attempts: 1 });
    expect(opts.sort).toEqual({ enqueuedAt: 1 });
    expect(opts.new).toBe(true);
  });

  test('claimNextJob returns null when no pending jobs', async () => {
    ProcessingJob.__mocks.findOneAndUpdate.mockResolvedValue(null);
    const res = await claimNextJob(cid);
    expect(res).toBeNull();
  });

  test('completeJob sets status to complete', async () => {
    ProcessingJob.__mocks.findByIdAndUpdate.mockResolvedValue({});
    await completeJob('job3', cid);
    const [id, update] = ProcessingJob.__mocks.findByIdAndUpdate.mock.calls[0];
    expect(id).toBe('job3');
    expect(update.status).toBe('complete');
    expect(update.completedAt).toBeInstanceOf(Date);
  });

  test('failJob sets status to pending and clears lease when attempts < 3', async () => {
    const save = jest.fn();
    const set = jest.fn();
    const job = { _id: 'job4', attempts: 2, status: 'processing', save, set };
    ProcessingJob.__mocks.findById.mockResolvedValue(job);

    await failJob('job4', new Error('boom'), cid);
    expect(job.status).toBe('pending');
    expect(set).toHaveBeenCalledWith({ startedAt: undefined, leaseExpiresAt: undefined });
    expect(save).toHaveBeenCalled();
  });

  test('failJob sets status to failed when attempts >= 3', async () => {
    const save = jest.fn();
    const set = jest.fn();
    const job = { _id: 'job5', attempts: 3, status: 'processing', save, set };
    ProcessingJob.__mocks.findById.mockResolvedValue(job);

    await failJob('job5', new Error('kaput'), cid);
    expect(job.status).toBe('failed');
    expect(save).toHaveBeenCalled();
  });

  test('findStuckJobs queries processing with expired lease and stale updatedAt', async () => {
    const jobs = [{ _id: 'j1' }];
    ProcessingJob.__mocks.find.mockResolvedValue(jobs);
    const res = await findStuckJobs(15);
    expect(res).toBe(jobs);
    const [filter] = ProcessingJob.__mocks.find.mock.calls[0];
    expect(filter.status).toBe('processing');
    expect(filter.attempts).toEqual({ $lt: 3 });
    expect(filter).toHaveProperty('leaseExpiresAt');
    expect(filter).toHaveProperty('updatedAt');
  });

  test('resetJob sets status pending and unsets startedAt/leaseExpiresAt', async () => {
    ProcessingJob.__mocks.findByIdAndUpdate.mockResolvedValue({});
    await resetJob('job6', cid);
    const [id, update] = ProcessingJob.__mocks.findByIdAndUpdate.mock.calls[0];
    expect(id).toBe('job6');
    expect(update.status).toBe('pending');
    expect(update.$unset).toEqual({ startedAt: '', leaseExpiresAt: '' });
  });
});
