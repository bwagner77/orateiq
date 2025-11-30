import request from 'supertest';
import createApp from '../../../src/app';
import jwt from 'jsonwebtoken';

jest.mock('../../../src/models/Speech', () => ({
  Speech: {
    findOne: jest.fn(),
  },
}));

jest.mock('../../../src/services/azureStorageService', () => ({
  generateSasUrl: jest.fn(),
}));

const { Speech } = require('../../../src/models/Speech');
const { generateSasUrl } = require('../../../src/services/azureStorageService');

const JWT_SECRET = 'test-secret-123456789012345678901234';
process.env.JWT_SECRET = JWT_SECRET;

function makeToken(userId = 'user-123') {
  return jwt.sign({ userId }, JWT_SECRET, { expiresIn: '1h' });
}

describe('GET /api/speeches/:id/audio-url', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (generateSasUrl as jest.Mock).mockResolvedValue('https://blob/url?sas=abc');
  });

  it('returns 200 with default TTL', async () => {
    const app = createApp();
    const token = makeToken('user-123');
    (Speech.findOne as jest.Mock).mockReturnValue({ select: jest.fn().mockResolvedValue({ id: 'sp-1', userId: 'user-123', audioMetadata: { filePath: 'blob-abc' } }) });
    const res = await request(app).get('/api/speeches/sp-1/audio-url').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.url).toContain('sas=abc');
    expect(res.body.ttlSeconds).toBe(600); // default then clamped to 600 or 900 depending
    expect(res.body.expiresAt).toBeDefined();
    expect(res.body.correlationId).toBeDefined();
  });

  it('returns 200 with custom TTL within range', async () => {
    const app = createApp();
    const token = makeToken('user-123');
    (Speech.findOne as jest.Mock).mockReturnValue({ select: jest.fn().mockResolvedValue({ id: 'sp-1', userId: 'user-123', audioMetadata: { filePath: 'blob-abc' } }) });
    const res = await request(app).get('/api/speeches/sp-1/audio-url?ttlSeconds=700').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.ttlSeconds).toBe(700);
  });

  it('returns 400 when TTL out of allowed range', async () => {
    const app = createApp();
    const token = makeToken('user-123');
    (Speech.findOne as jest.Mock).mockResolvedValue({ id: 'sp-1', userId: 'user-123', audioMetadata: { filePath: 'blob-abc' } });
    const res = await request(app).get('/api/speeches/sp-1/audio-url?ttlSeconds=100').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('returns 404 when speech not found', async () => {
    const app = createApp();
    const token = makeToken('user-123');
    (Speech.findOne as jest.Mock).mockReturnValue({ select: jest.fn().mockResolvedValue(null) });
    const res = await request(app).get('/api/speeches/sp-404/audio-url').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(404);
  });

  it('returns 403 when user does not own speech', async () => {
    const app = createApp();
    const token = makeToken('user-123');
    (Speech.findOne as jest.Mock).mockReturnValue({ select: jest.fn().mockResolvedValue({ id: 'sp-1', userId: 'other', audioMetadata: { filePath: 'blob-abc' } }) });
    const res = await request(app).get('/api/speeches/sp-1/audio-url').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(403);
  });

  it('returns 404 when audio metadata missing', async () => {
    const app = createApp();
    const token = makeToken('user-123');
    (Speech.findOne as jest.Mock).mockReturnValue({ select: jest.fn().mockResolvedValue({ id: 'sp-1', userId: 'user-123', audioMetadata: null }) });
    const res = await request(app).get('/api/speeches/sp-1/audio-url').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(404);
  });
});
