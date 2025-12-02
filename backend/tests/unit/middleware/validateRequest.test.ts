import request from 'supertest'
import express, { Request, Response } from 'express'
import { validate, isRequiredString } from '../../../src/middleware/validateRequest'

describe('validateRequest middleware', () => {
  it('passes through when no validation errors', async () => {
    const app = express()
    app.use(express.json())
    app.get('/ok', (_req: Request, res: Response) => res.json({ ok: true }))
    app.use(validate([]) as any)
    const res = await request(app).get('/ok')
    expect(res.status).toBe(200)
    expect(res.body).toEqual({ ok: true })
  })

  it('returns 400 when a required string is missing or invalid', async () => {
    const app = express()
    app.use(express.json())
    app.post(
      '/bad',
      validate([
        { field: 'title', check: isRequiredString(100), message: 'Title required' },
        { field: 'description', check: isRequiredString(1000), message: 'Description required' }
      ]) as any,
      (_req: Request, res: Response) => res.json({ ok: true })
    )
    const res = await request(app).post('/bad').send({ title: '', description: 123 })
    expect(res.status).toBe(400)
    expect(res.body).toEqual(
      expect.objectContaining({
        error: expect.objectContaining({ message: expect.stringMatching(/Validation failed|Title required|Description required/) })
      })
    )
  })
})
