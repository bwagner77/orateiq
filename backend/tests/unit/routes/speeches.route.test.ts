import express from 'express'
import request from 'supertest'

// Use real router
import router from '../../../src/routes/speeches'

// Mock authenticate to inject user or simulate missing
jest.mock('../../../src/middleware/authenticate', () => ({
  authenticate: (req: any, _res: any, next: any) => {
    // If header missing, simulate no user for 401
    if (!req.headers.authorization) {
      req.user = null
    } else {
      req.user = { userId: 'usr-1' }
    }
    next()
  }
}))

// Mock models and services
jest.mock('../../../src/models/Speech', () => ({
  Speech: { findOne: jest.fn(), create: jest.fn(), countDocuments: jest.fn(), find: jest.fn(() => ({ sort: () => ({ skip: () => ({ limit: () => ({ select: () => [] }) }) }) })) }
}))
jest.mock('../../../src/models/ProcessingJob', () => ({
  ProcessingJob: { findOne: jest.fn(), deleteOne: jest.fn() }
}))
jest.mock('../../../src/models/Feedback', () => ({
  Feedback: { deleteMany: jest.fn() }
}))
jest.mock('../../../src/services/azureStorageService', () => ({
  uploadAudio: jest.fn().mockResolvedValue({ blobName: 'blob-abc', uploadedAt: new Date().toISOString() }),
  deleteAudio: jest.fn().mockResolvedValue(undefined),
  generateSasUrl: jest.fn().mockResolvedValue('https://example.com/audio')
}))
jest.mock('../../../src/services/queueService', () => ({ enqueue: jest.fn() }))

import { Speech } from '../../../src/models/Speech'
import { generateSasUrl } from '../../../src/services/azureStorageService'
import { enqueue } from '../../../src/services/queueService'
import { ProcessingJob } from '../../../src/models/ProcessingJob'
import { Feedback } from '../../../src/models/Feedback'

describe('speeches routes quick-win tests', () => {
  const app = express()
  app.use(express.json())
  app.use(router)

  beforeEach(() => {
    ;(Speech.findOne as jest.Mock).mockReset()
    ;(Speech.create as jest.Mock).mockReset()
    ;(generateSasUrl as jest.Mock).mockReset().mockResolvedValue('https://example.com/audio')
    ;(enqueue as jest.Mock).mockReset().mockResolvedValue(undefined)
    ;(ProcessingJob.findOne as jest.Mock).mockReset()
    ;(ProcessingJob.deleteOne as jest.Mock).mockReset()
    ;(Feedback.deleteMany as jest.Mock).mockReset()
  })

  it('audio-url: 403 when user does not own speech', async () => {
    ;(Speech.findOne as jest.Mock).mockReturnValue({
      select: jest.fn().mockReturnThis(),
      lean: jest.fn().mockResolvedValue({ id: 'sp-1', userId: 'usr-other', audioMetadata: { filePath: 'x' } })
    })
    const res = await request(app).get('/api/speeches/sp-1/audio-url').set('Authorization', 'Bearer x')
    expect(res.status).toBe(403)
  })

  it('audio-url: 400 for invalid ttlSeconds', async () => {
    ;(Speech.findOne as jest.Mock).mockReturnValue({
      select: jest.fn().mockReturnThis(),
      lean: jest.fn().mockResolvedValue({ id: 'sp-1', userId: 'usr-1', audioMetadata: { filePath: 'path' } })
    })
    const res = await request(app).get('/api/speeches/sp-1/audio-url').set('Authorization', 'Bearer x').query({ ttlSeconds: '100' })
    expect(res.status).toBe(400)
    const res2 = await request(app).get('/api/speeches/sp-1/audio-url').set('Authorization', 'Bearer x').query({ ttlSeconds: '4000' })
    expect(res2.status).toBe(400)
  })

  it('audio-url: 404 when audio not available', async () => {
    ;(Speech.findOne as jest.Mock).mockReturnValue({
      select: jest.fn().mockResolvedValue({ id: 'sp-1', userId: 'usr-1', audioMetadata: null })
    })
    const res = await request(app).get('/api/speeches/sp-1/audio-url').set('Authorization', 'Bearer x')
    expect(res.status).toBe(404)
  })

  it('audio-url: 200 with default TTL when authorized', async () => {
    ;(Speech.findOne as jest.Mock).mockReturnValue({
      select: jest.fn().mockResolvedValue({ id: 'sp-1', userId: 'usr-1', audioMetadata: { filePath: 'path' } })
    })
    const res = await request(app).get('/api/speeches/sp-1/audio-url').set('Authorization', 'Bearer x')
    expect(res.status).toBe(200)
    // Normalized response fields per spec
    expect(res.body).toHaveProperty('url')
    // ttlSeconds defaults to 600 in service before 900 preference
    expect(res.body).toHaveProperty('ttlSeconds')
  })

  it('detail: 404 when speech not found', async () => {
    ;(Speech.findOne as jest.Mock).mockResolvedValue(null)
    const res = await request(app).get('/api/speeches/sp-404').set('Authorization', 'Bearer x')
    expect(res.status).toBe(404)
  })

  it('detail: 200 returns speech with audioUrl when owner', async () => {
    ;(Speech.findOne as jest.Mock).mockResolvedValue({
      id: 'sp-1',
      userId: 'usr-1',
      audioMetadata: { filePath: 'file' },
      title: 't',
      description: null,
      recordDate: new Date().toISOString(),
      status: 'uploaded',
      lastStageTimestamps: {},
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    })
    const res = await request(app).get('/api/speeches/sp-1').set('Authorization', 'Bearer x')
    expect(res.status).toBe(200)
    expect(res.body?.speech).toHaveProperty('audioUrl')
    expect(res.body?.speech).toHaveProperty('audioUrlExpiresAt')
  })

  it('detail: 200 even if audio URL generation fails', async () => {
    ;(Speech.findOne as jest.Mock).mockResolvedValue({
      id: 'sp-1',
      userId: 'usr-1',
      audioMetadata: { filePath: 'file' },
      title: 't',
      description: null,
      recordDate: new Date().toISOString(),
      status: 'uploaded',
      lastStageTimestamps: {},
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    })
    const { generateSasUrl } = require('../../../src/services/azureStorageService')
    ;(generateSasUrl as jest.Mock).mockRejectedValueOnce(new Error('boom'))
    const res = await request(app).get('/api/speeches/sp-1').set('Authorization', 'Bearer x')
    expect(res.status).toBe(200)
    expect(res.body?.speech?.audioUrl).toBeNull()
    expect(res.body?.speech?.audioUrlExpiresAt).toBeNull()
  })

  it('upload: returns 500 when queue enqueue fails', async () => {
    ;(enqueue as jest.Mock).mockRejectedValue(new Error('Queue failure'))
    // Need a file upload; use supertest field with buffer
    const res = await request(app)
      .post('/api/speeches/upload')
      .set('Authorization', 'Bearer x')
      .field('title', 'My Speech')
      .attach('file', Buffer.from('RIFF....WAVE'), { filename: 'a.wav', contentType: 'audio/wav' })
    expect(res.status).toBe(500)
    expect(res.body).toEqual(expect.objectContaining({ error: expect.objectContaining({ message: expect.stringMatching(/Internal Server Error|Queue failure/i) }) }))
  })

  it('retry: 400 when status not failed/uploaded', async () => {
    ;(Speech.findOne as jest.Mock).mockResolvedValue({ id: 'sp-1', userId: 'usr-1', isDeleted: false, status: 'processing', save: jest.fn(), lastStageTimestamps: {} })
    const res = await request(app).post('/api/speeches/sp-1/retry').set('Authorization', 'Bearer x')
    expect(res.status).toBe(400)
  })

  it('delete: 200 soft delete path', async () => {
    const speechDoc: any = { id: 'sp-1', userId: 'usr-1', isDeleted: false, save: jest.fn() }
    ;(Speech.findOne as jest.Mock).mockResolvedValue(speechDoc)
    const res = await request(app).delete('/api/speeches/sp-1').set('Authorization', 'Bearer x')
    expect(res.status).toBe(200)
    expect(res.body).toEqual(expect.objectContaining({ message: expect.stringMatching(/marked for deletion/i) }))
  })

  // Note: permanent delete path involves transactions; covered by integration tests

  it('restore: 404 when deleted speech not found', async () => {
    ;(Speech.findOne as jest.Mock).mockResolvedValue(null)
    const res = await request(app).post('/api/speeches/sp-1/restore').set('Authorization', 'Bearer x')
    expect(res.status).toBe(404)
  })

  it('restore: 400 when retention expired', async () => {
    const speechDoc: any = {
      id: 'sp-1',
      userId: 'usr-1',
      isDeleted: true,
      retainedUntil: new Date(Date.now() - 1000),
      save: jest.fn()
    }
    ;(Speech.findOne as jest.Mock).mockResolvedValue(speechDoc)
    const res = await request(app).post('/api/speeches/sp-1/restore').set('Authorization', 'Bearer x')
    expect(res.status).toBe(400)
  })

  it('restore: 200 when within retention window', async () => {
    const speechDoc: any = {
      id: 'sp-1',
      userId: 'usr-1',
      isDeleted: true,
      retainedUntil: new Date(Date.now() + 24 * 3600 * 1000),
      save: jest.fn()
    }
    ;(Speech.findOne as jest.Mock).mockResolvedValue(speechDoc)
    const res = await request(app).post('/api/speeches/sp-1/restore').set('Authorization', 'Bearer x')
    expect(res.status).toBe(200)
    expect(res.body).toHaveProperty('speech')
    expect(res.body.speech).toEqual(expect.objectContaining({ id: 'sp-1', isDeleted: false }))
  })

  it('retry: 404 when speech not found', async () => {
    ;(Speech.findOne as jest.Mock).mockResolvedValue(null)
    const res = await request(app).post('/api/speeches/sp-404/retry').set('Authorization', 'Bearer x')
    expect(res.status).toBe(404)
  })

  it('retry: 200 when job failed (re-enqueue)', async () => {
    const speechDoc: any = { id: 'sp-1', userId: 'usr-1', isDeleted: false, status: 'failed', save: jest.fn(), lastStageTimestamps: {} }
    ;(Speech.findOne as jest.Mock).mockResolvedValue(speechDoc)
    ;(ProcessingJob.findOne as jest.Mock).mockResolvedValue({ _id: 'job1', status: 'failed' })
    const res = await request(app).post('/api/speeches/sp-1/retry').set('Authorization', 'Bearer x')
    expect(res.status).toBe(200)
    expect(enqueue).toHaveBeenCalledWith('sp-1', 'usr-1', expect.any(String))
  })

  it('list: 200 with status filter applied', async () => {
    const res = await request(app).get('/api/speeches').set('Authorization', 'Bearer x').query({ status: 'uploaded', page: '1', limit: '5' })
    expect(res.status).toBe(200)
    expect(res.body).toHaveProperty('pagination')
  })

  it('list: 200 includeDeleted=true and invalid status ignored', async () => {
    const res = await request(app)
      .get('/api/speeches')
      .set('Authorization', 'Bearer x')
      .query({ includeDeleted: 'true', status: 'not-a-real-status', page: '2', limit: '3' })
    expect(res.status).toBe(200)
    expect(res.body).toHaveProperty('pagination')
  })

  it('list: 200 with mode filter applied', async () => {
    const res = await request(app).get('/api/speeches').set('Authorization', 'Bearer x').query({ mode: 'evaluation' })
    expect(res.status).toBe(200)
    expect(res.body).toHaveProperty('pagination')
  })

  it('patch: 400 when invalid title provided', async () => {
    ;(Speech.findOne as jest.Mock).mockResolvedValue({ id: 'sp-1', userId: 'usr-1', isDeleted: false, save: jest.fn() })
    const res = await request(app).patch('/api/speeches/sp-1').set('Authorization', 'Bearer x').send({ title: '' })
    expect(res.status).toBe(400)
  })

  it('patch: 400 when description too long', async () => {
    ;(Speech.findOne as jest.Mock).mockResolvedValue({ id: 'sp-1', userId: 'usr-1', isDeleted: false, save: jest.fn() })
    const longDesc = 'a'.repeat(1001)
    const res = await request(app).patch('/api/speeches/sp-1').set('Authorization', 'Bearer x').send({ description: longDesc })
    expect(res.status).toBe(400)
  })

  it('patch: 200 when description set to null', async () => {
    const save = jest.fn()
    ;(Speech.findOne as jest.Mock).mockResolvedValue({ id: 'sp-1', userId: 'usr-1', isDeleted: false, save })
    const res = await request(app).patch('/api/speeches/sp-1').set('Authorization', 'Bearer x').send({ description: null })
    expect(res.status).toBe(200)
    expect(res.body?.speech?.description).toBeNull()
    expect(save).toHaveBeenCalled()
  })

  it('upload: 400 when file missing', async () => {
    const res = await request(app)
      .post('/api/speeches/upload')
      .set('Authorization', 'Bearer x')
      .field('title', 'Missing file')
    expect(res.status).toBe(400)
  })
})
