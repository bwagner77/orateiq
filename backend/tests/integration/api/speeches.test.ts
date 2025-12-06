import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import jwt from 'jsonwebtoken';
import { createApp } from '../../../src/app';
import { Speech } from '../../../src/models/Speech';

process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-secret-123';

function signAccess(userId: string) {
  return jwt.sign({ userId }, process.env.JWT_SECRET as string, { expiresIn: '15m' });
}

describe('GET /api/speeches list endpoint', () => {
  const app = createApp();
  const userId = `usr-${Date.now()}-LIST-A`;
  const token = signAccess(userId);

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
    await Speech.deleteMany({ userId } as any);
  });

  test('excludes transcript.text field from list results (T180)', async () => {
    await Speech.create({
      id: `sp-list-${Date.now()}-1`,
      userId,
      title: 'List Speech 1',
      description: null,
      recordDate: new Date(),
      status: 'feedback_ready',
      audioMetadata: { filePath: 'blob/path', format: 'MP3', fileSize: 100, duration: 10, sampleRate: null, uploadedAt: new Date() },
      transcript: { text: 'SECRET TRANSCRIPT SHOULD NOT BE HERE', wordCount: 5, language: 'en-US', confidence: 0.9, generatedAt: new Date() },
      speechAnalysis: { speechRate: 120, fillerWordCount: 2, pauseCount: 0, averageConfidence: 0.9, generatedAt: new Date() },
      isDeleted: false,
      lastStageTimestamps: { uploaded: new Date() },
      createdAt: new Date(),
      updatedAt: new Date()
    } as any);

    const res = await request(app)
      .get('/api/speeches?page=1&limit=10')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.speeches)).toBe(true);
    expect(res.body.speeches.length).toBeGreaterThanOrEqual(1);
    const first = res.body.speeches[0];
    // Transcript field may exist but transcript.text should be omitted
    if (first.transcript) {
      expect(first.transcript.text).toBeUndefined();
    }
    // Ensure title present
    expect(first.title).toBe('List Speech 1');
  });
});
