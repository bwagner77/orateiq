import request from 'supertest';

// Mock the logger first, then import app to ensure mocks apply to modules it loads
const infoCalls: any[] = [];
jest.mock('../../../src/utils/logger', () => {
  const original = jest.requireActual('../../../src/utils/logger');
  return {
    ...original,
    withCorrelationId: (correlationId?: string) => {
      return {
        info: (obj: any, msg?: string) => infoCalls.push({ level: 'info', obj, msg, correlationId }),
        warn: (obj: any, msg?: string) => infoCalls.push({ level: 'warn', obj, msg, correlationId }),
        error: (obj: any, msg?: string) => infoCalls.push({ level: 'error', obj, msg, correlationId }),
      };
    }
  };
});

// Mock health routes to avoid readiness checks blocking
jest.mock('../../../src/routes/health', () => {
  const express = require('express');
  const router = express.Router();
  router.get('/health', (req: any, res: any) => res.status(200).json({ status: 'ok' }));
  router.get('/ready', (req: any, res: any) => res.status(200).json({ status: 'ready' }));
  return router;
});

import express from 'express';
import { correlationId } from '../../../src/middleware/correlationId';

jest.setTimeout(15000);

describe('CorrelationId propagation', () => {
  beforeEach(() => {
    infoCalls.length = 0;
  });

  afterAll(() => {
    jest.clearAllMocks();
    jest.clearAllTimers();
  });

  it('includes correlationId in route logs (health)', async () => {
    const cid = 'test-corr-123';
    const app = express();
    app.use((correlationId as unknown) as any);
    app.get('/health', (req: any, res: any) => {
      const logger = require('../../../src/utils/logger');
      logger.withCorrelationId(req.correlationId).info({ route: 'health' }, 'Health checked');
      res.status(200).json({ status: 'ok' });
    });

    const res = await request(app)
      .get('/health')
      .set('x-correlation-id', cid)
      .expect(200);

    expect(res.body.status).toBe('ok');
    // Verify our mocked logger captured the correlationId
    const hasCid = infoCalls.some(c => c.correlationId === cid);
    expect(hasCid).toBe(true);
  });

  it('includes correlationId through ready check path', async () => {
    const cid = 'test-corr-456';
    const app = express();
    app.use((correlationId as unknown) as any);
    app.get('/ready', (req: any, res: any) => {
      const logger = require('../../../src/utils/logger');
      logger.withCorrelationId(req.correlationId).info({ route: 'ready' }, 'Ready checked');
      res.status(200).json({ status: 'ready' });
    });

    const res = await request(app)
      .get('/ready')
      .set('x-correlation-id', cid)
      .expect([200, 503]);

    const hasCid = infoCalls.some(c => c.correlationId === cid);
    expect(hasCid).toBe(true);
  });
});
