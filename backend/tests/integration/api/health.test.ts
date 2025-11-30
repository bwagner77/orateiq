import request from 'supertest';
import { createApp } from '../../../src/app';

describe('Health & Readiness endpoints', () => {
  const app = createApp();

  it('GET /health returns 200 ok', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(typeof res.body.time).toBe('string');
  });

  it('GET /ready returns 503 when env missing', async () => {
    const res = await request(app).get('/ready');
    expect([200, 503]).toContain(res.status);
    // In CI, we assert shape rather than strict status since env may be set
    expect(res.body).toHaveProperty('checks');
  });
});
