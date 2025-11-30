import request from 'supertest';
import createApp from '../../../src/app';
import jwt from 'jsonwebtoken';

jest.mock('../../../src/services/azureStorageService', () => ({
  uploadAudio: jest.fn(),
  deleteAudio: jest.fn(),
}));

jest.mock('../../../src/services/queueService', () => ({
  enqueue: jest.fn(),
}));

jest.mock('../../../src/models/Speech', () => ({
  Speech: {
    create: jest.fn(async (doc: any) => doc),
  },
}));

const { uploadAudio } = require('../../../src/services/azureStorageService');
const { enqueue } = require('../../../src/services/queueService');
const { Speech } = require('../../../src/models/Speech');

const JWT_SECRET = 'test-secret-123456789012345678901234';
process.env.JWT_SECRET = JWT_SECRET;

function makeToken(userId = 'user-123') {
  return jwt.sign({ userId }, JWT_SECRET, { expiresIn: '1h' });
}

function makeApp() {
  return createApp();
}

describe('POST /api/speeches/upload', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (uploadAudio as jest.Mock).mockResolvedValue({ blobName: 'blob-abc', url: 'https://blob/url', uploadedAt: new Date() });
    (enqueue as jest.Mock).mockResolvedValue({ _id: 'job-1' });
    (Speech.create as jest.Mock).mockImplementation(async (doc: any) => doc);
  });

  const validFile = Buffer.from('dummy');

  it('returns 201 on success with Speech document', async () => {
    const app = makeApp();
    const token = makeToken();
    const res = await request(app)
      .post('/api/speeches/upload')
      .set('Authorization', `Bearer ${token}`)
      .attach('file', validFile, { filename: 'test.mp3', contentType: 'audio/mpeg' })
      .field('title', 'My Practice Speech')
      .field('mode', 'practice');

    expect(res.status).toBe(201);
    expect(res.body.correlationId).toBeDefined();
    expect(res.body.speech).toBeDefined();
    expect(Speech.create).toHaveBeenCalled();
    expect(enqueue).toHaveBeenCalled();
  });

  it('returns 400 when missing file', async () => {
    const app = makeApp();
    const token = makeToken();
    const res = await request(app)
      .post('/api/speeches/upload')
      .set('Authorization', `Bearer ${token}`)
      .field('title', 'No file case');
    expect(res.status).toBe(400);
    expect(res.body.correlationId).toBeDefined();
    expect(res.body.error.message).toMatch(/Audio file required/i);
  });

  it('returns 400 when file too large', async () => {
    const app = makeApp();
    const token = makeToken();
    const bigBuf = Buffer.alloc(104857601, 0);
    const res = await request(app)
      .post('/api/speeches/upload')
      .set('Authorization', `Bearer ${token}`)
      .attach('file', bigBuf, { filename: 'big.mp3', contentType: 'audio/mpeg' })
      .field('title', 'Too big');
    expect(res.status).toBe(400);
    expect(res.body.error.message).toMatch(/exceeds 100MB/i);
  });

  it('returns 400 when invalid MIME', async () => {
    const app = makeApp();
    const token = makeToken();
    const res = await request(app)
      .post('/api/speeches/upload')
      .set('Authorization', `Bearer ${token}`)
      .attach('file', validFile, { filename: 'bad.xyz', contentType: 'application/octet-stream' })
      .field('title', 'Bad type');
    expect(res.status).toBe(400);
    expect(res.body.error.message).toMatch(/Unsupported audio format/i);
  });

  it('returns 400 when missing title', async () => {
    const app = makeApp();
    const token = makeToken();
    const res = await request(app)
      .post('/api/speeches/upload')
      .set('Authorization', `Bearer ${token}`)
      .attach('file', validFile, { filename: 'test.mp3', contentType: 'audio/mpeg' });
    expect(res.status).toBe(400);
    expect(res.body.error.message).toMatch(/Title required/i);
  });

  it('returns 400 when invalid mode', async () => {
    const app = makeApp();
    const token = makeToken();
    const res = await request(app)
      .post('/api/speeches/upload')
      .set('Authorization', `Bearer ${token}`)
      .attach('file', validFile, { filename: 'test.mp3', contentType: 'audio/mpeg' })
      .field('title', 'Title')
      .field('mode', 'invalid-mode');
    expect(res.status).toBe(400);
    expect(res.body.error.message).toMatch(/Invalid mode/i);
  });

  it('returns 401 when unauthenticated', async () => {
    const app = makeApp();
    const res = await request(app)
      .post('/api/speeches/upload')
      .attach('file', validFile, { filename: 'test.mp3', contentType: 'audio/mpeg' })
      .field('title', 'Title');
    expect(res.status).toBe(401);
  });

  it('returns 500 and no Speech created when Azure upload fails', async () => {
    const app = makeApp();
    const token = makeToken();
    (uploadAudio as jest.Mock).mockRejectedValueOnce(new Error('Azure failure'));
    const res = await request(app)
      .post('/api/speeches/upload')
      .set('Authorization', `Bearer ${token}`)
      .attach('file', validFile, { filename: 'test.mp3', contentType: 'audio/mpeg' })
      .field('title', 'Title');
    expect(res.status).toBe(500);
    expect(Speech.create).not.toHaveBeenCalled();
  });

  it('returns 500 when enqueue fails; Speech.create called', async () => {
    const app = makeApp();
    const token = makeToken();
    (enqueue as jest.Mock).mockRejectedValueOnce(new Error('Queue failure'));
    const res = await request(app)
      .post('/api/speeches/upload')
      .set('Authorization', `Bearer ${token}`)
      .attach('file', validFile, { filename: 'test.mp3', contentType: 'audio/mpeg' })
      .field('title', 'Title');
    expect(res.status).toBe(500);
    expect(Speech.create).toHaveBeenCalled();
  });
});
