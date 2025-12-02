import express from 'express'
import request from 'supertest'

// Mock authenticate to inject user
jest.mock('../../../src/middleware/authenticate', () => ({
  authenticate: (_req: any, _res: any, next: any) => {
    (_req as any).user = { userId: 'usr-1' }
    next()
  }
}))

// Mock models
jest.mock('../../../src/models/Speech', () => ({
  Speech: { findOne: jest.fn() }
}))

jest.mock('../../../src/models/AIFeedback', () => ({
  AIFeedback: {
    findOne: jest.fn().mockResolvedValue({ lean: jest.fn().mockResolvedValue(null) })
  }
}))

import router from '../../../src/routes/feedback'
import { Speech } from '../../../src/models/Speech'
import { AIFeedback } from '../../../src/models/AIFeedback'

describe('GET /api/speeches/:speechId/feedback', () => {
  const app = express()
  app.use(express.json())
  app.use(router)

  beforeEach(() => {
    (Speech.findOne as jest.Mock).mockReset()
    ;(AIFeedback.findOne as jest.Mock)
      .mockReset()
      .mockResolvedValue({ lean: jest.fn().mockResolvedValue(null) })
  })

  it('404 when speech not found', async () => {
    ;(Speech.findOne as jest.Mock).mockResolvedValue(null)
    const res = await request(app).get('/api/speeches/sp-404/feedback')
    expect(res.status).toBe(404)
    expect(res.body).toEqual(expect.objectContaining({ error: expect.objectContaining({ message: 'Speech not found' }) }))
  })

  it('403 when user not owner', async () => {
    ;(Speech.findOne as jest.Mock).mockResolvedValue({ id: 'sp-1', userId: 'usr-2', isDeleted: false })
    const res = await request(app).get('/api/speeches/sp-1/feedback')
    expect(res.status).toBe(403)
    expect(res.body).toEqual(expect.objectContaining({ error: expect.objectContaining({ message: 'Forbidden' }) }))
  })

  it('returns feedback: null when not ready', async () => {
    ;(Speech.findOne as jest.Mock).mockResolvedValue({ id: 'sp-1', userId: 'usr-1', isDeleted: false, aiFeedback: null })
    ;(AIFeedback.findOne as jest.Mock).mockResolvedValue({ lean: jest.fn().mockResolvedValue(null) })
    const res = await request(app).get('/api/speeches/sp-1/feedback')
    expect(res.status).toBeGreaterThanOrEqual(200)
    expect(res.status).toBeLessThan(300)
    expect(res.body).toEqual(expect.objectContaining({ feedback: null, message: expect.stringMatching(/not ready/i) }))
  })

  it('200 with inline feedback when present', async () => {
    ;(Speech.findOne as jest.Mock).mockResolvedValue({ id: 'sp-1', userId: 'usr-1', isDeleted: false, aiFeedback: { score: 0.9 } })
    const res = await request(app).get('/api/speeches/sp-1/feedback')
    expect(res.status).toBe(200)
    expect(res.body).toEqual(expect.objectContaining({ feedback: expect.objectContaining({ score: 0.9 }) }))
  })
})
