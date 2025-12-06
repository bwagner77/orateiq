import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import jwt from 'jsonwebtoken';
import { createApp } from '../../../src/app';
import { Speech } from '../../../src/models/Speech';

// Ensure JWT secret is set for authenticate middleware in tests
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-secret-123';

function signAccess(userId: string, roles: string[] = []) {
  const secret = process.env.JWT_SECRET || 'local-dev-secret-please-change';
  return jwt.sign({ userId, roles }, secret, { expiresIn: '15m' });
}

describe('GET /api/speeches/:id/status', () => {
  const app = createApp();
  const userA = `usr-${Date.now()}-A`;
  const userB = `usr-${Date.now()}-B`;
  const tokenA = signAccess(userA);
  const tokenB = signAccess(userB);

  let mongoServer: MongoMemoryServer;

  beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create();
    const uri = mongoServer.getUri('speech_trainer');
    await mongoose.connect(uri);
  });

  afterAll(async () => {
    await mongoose.connection.close();
    if (mongoServer) {
      await mongoServer.stop();
    }
  });

  afterEach(async () => {
    await Speech.deleteMany({ id: /test-status-/ } as any);
  });

  test('404 Not Found for non-existent speech', async () => {
    const res = await request(app)
      .get('/api/speeches/test-status-404/status')
      .set('Authorization', `Bearer ${tokenA}`);
    // Debug output
    // eslint-disable-next-line no-console
    console.log('404 body:', res.body);
    expect(res.status).toBe(404);
    expect(res.body?.error?.message).toBeDefined();
  });

  test('403 Forbidden when accessing another user\'s speech', async () => {
    const spId = `test-status-403-${Date.now()}`;
    await Speech.create({
      id: spId,
      userId: userA,
      title: 'Test Speech',
      description: null,
      recordDate: new Date(),
      status: 'uploaded',
      audioMetadata: {
        filePath: 'blob/path',
        format: 'MP3',
        fileSize: 1024,
        duration: 10,
        sampleRate: null,
        uploadedAt: new Date(),
      },
      isDeleted: false,
      lastStageTimestamps: { uploaded: new Date() },
      createdAt: new Date(),
      updatedAt: new Date(),
    } as any);

    const res = await request(app)
      .get(`/api/speeches/${spId}/status`)
      .set('Authorization', `Bearer ${tokenB}`);
    // eslint-disable-next-line no-console
    console.log('403 body:', res.body);
    expect(res.status).toBe(403);
    expect(res.body?.error?.message).toBe('Forbidden');
  });

  test('200 Success returns expected fields for owner', async () => {
    const spId = `test-status-200-${Date.now()}`;
    const now = new Date();
    await Speech.create({
      id: spId,
      userId: userA,
      title: 'My Speech',
      description: null,
      recordDate: now,
      status: 'feedback_ready',
      audioMetadata: {
        filePath: 'blob/path',
        format: 'MP3',
        fileSize: 2048,
        duration: 12,
        sampleRate: null,
        uploadedAt: now,
      },
      isDeleted: false,
      lastStageTimestamps: {
        uploaded: now,
        transcribing: now,
        analyzing: now,
        feedback_ready: now,
      },
      createdAt: now,
      updatedAt: now,
    } as any);

    const res = await request(app)
      .get(`/api/speeches/${spId}/status`)
      .set('Authorization', `Bearer ${tokenA}`);
    // eslint-disable-next-line no-console
    console.log('200 body:', res.body);
    expect(res.status).toBe(200);

    expect(res.body).toMatchObject({
      id: spId,
      status: 'feedback_ready',
    });
    expect(typeof res.body.updatedAt).toBe('string');
    expect(res.body.lastStageTimestamps).toBeDefined();
    expect(typeof res.body.lastStageTimestamps.uploaded).toBe('string');
  });
});
