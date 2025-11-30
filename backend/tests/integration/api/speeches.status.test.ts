import request from 'supertest';
import createApp from '../../../src/app';
import jwt from 'jsonwebtoken';

jest.mock('../../../src/models/Speech', () => ({
  Speech: {
    findOne: jest.fn(),
  },
}));

jest.mock('../../../src/models/ProcessingJob', () => ({
  ProcessingJob: {
    findOne: jest.fn(),
  },
}));

const { Speech } = require('../../../src/models/Speech');
const { ProcessingJob } = require('../../../src/models/ProcessingJob');

const JWT_SECRET = 'test-secret-123456789012345678901234';
process.env.JWT_SECRET = JWT_SECRET;

function makeToken(userId = 'user-123') {
  return jwt.sign({ userId }, JWT_SECRET, { expiresIn: '1h' });
}

describe('GET /api/speeches/:id/status', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('returns 200 with status and job progress', async () => {
    const app = createApp();
    const token = makeToken('user-123');
    (Speech.findOne as jest.Mock).mockReturnValue({ select: jest.fn().mockResolvedValue({ id: 'sp-1', status: 'transcribing', userId: 'user-123', lastStageTimestamps: {}, updatedAt: new Date() }) });
    (ProcessingJob.findOne as jest.Mock).mockReturnValue({ select: jest.fn().mockResolvedValue({ status: 'processing', attempts: 2, lastError: null }) });
    const res = await request(app).get('/api/speeches/sp-1/status').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.id).toBe('sp-1');
    expect(res.body.status).toBe('transcribing');
    expect(res.body.progress.jobStatus).toBe('processing');
    expect(res.body.correlationId).toBeDefined();
  });

  it('returns 404 when speech not found', async () => {
    const app = createApp();
    const token = makeToken('user-123');
    (Speech.findOne as jest.Mock).mockReturnValue({ select: jest.fn().mockResolvedValue(null) });
    const res = await request(app).get('/api/speeches/sp-404/status').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(404);
  });

  it('returns 403 when user does not own speech', async () => {
    const app = createApp();
    const token = makeToken('user-123');
    (Speech.findOne as jest.Mock).mockReturnValue({ select: jest.fn().mockResolvedValue({ id: 'sp-1', status: 'uploaded', userId: 'other-user', lastStageTimestamps: {}, updatedAt: new Date() }) });
    const res = await request(app).get('/api/speeches/sp-1/status').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(403);
  });
});
