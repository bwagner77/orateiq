import express from 'express'
import request from 'supertest'

jest.mock('../../../src/models/User', () => ({
  User: { findOne: jest.fn(), create: jest.fn() }
}))

jest.mock('bcryptjs', () => ({
  hash: jest.fn().mockResolvedValue('hash'),
  compare: jest.fn().mockResolvedValue(false)
}))

jest.mock('jsonwebtoken', () => ({
  sign: jest.fn().mockReturnValue('token'),
  verify: jest.fn((token: string, _secret: any, opts: any) => {
    if (opts?.audience === 'refresh' && token === 'bad') {
      throw new Error('bad token')
    }
    return { userId: 'usr-1' }
  })
}))

import router from '../../../src/routes/auth'
import { User } from '../../../src/models/User'
import bcrypt from 'bcryptjs'

describe('auth routes', () => {
  const app = express()
  app.use(express.json())
  app.use(router)

  beforeEach(() => {
    ;(User.findOne as jest.Mock).mockReset()
    ;(User.create as jest.Mock).mockReset()
    ;(bcrypt.compare as jest.Mock).mockResolvedValue(false)
    process.env.JWT_SECRET = 'secret'
    process.env.JWT_REFRESH_SECRET = 'secret'
  })

  it('register: 400 invalid email/password', async () => {
    const res = await request(app).post('/api/auth/register').send({ email: 'bad', password: 'short' })
    expect(res.status).toBe(400)
  })

  it('login: 401 when user not found', async () => {
    ;(User.findOne as jest.Mock).mockResolvedValue(null)
    const res = await request(app).post('/api/auth/login').send({ email: 'a@b.com', password: 'pass1234' })
    expect(res.status).toBe(401)
  })

  it('login: 401 when password mismatch', async () => {
    ;(User.findOne as jest.Mock).mockResolvedValue({ id: 'usr-1', email: 'a@b.com', passwordHash: 'hash', save: jest.fn() })
    ;(bcrypt.compare as jest.Mock).mockResolvedValue(false)
    const res = await request(app).post('/api/auth/login').send({ email: 'a@b.com', password: 'wrongpass' })
    expect(res.status).toBe(401)
  })

  it('login: 200 when credentials valid', async () => {
    ;(User.findOne as jest.Mock).mockResolvedValue({ id: 'usr-1', email: 'a@b.com', passwordHash: 'hash', roles: [], save: jest.fn() })
    ;(bcrypt.compare as jest.Mock).mockResolvedValue(true)
    const res = await request(app).post('/api/auth/login').send({ email: 'a@b.com', password: 'pass1234' })
    expect(res.status).toBe(200)
    expect(res.body).toEqual(expect.objectContaining({ accessToken: expect.any(String), refreshToken: expect.any(String) }))
  })

  it('register: 201 when new user', async () => {
    ;(User.findOne as jest.Mock).mockResolvedValue(null)
    ;(User.create as jest.Mock).mockResolvedValue({ id: 'usr-1', email: 'a@b.com' })
    const res = await request(app).post('/api/auth/register').send({ email: 'a@b.com', password: 'pass1234' })
    expect(res.status).toBe(201)
    expect(res.body).toEqual(expect.objectContaining({ user: expect.objectContaining({ id: 'usr-1' }) }))
  })

  it('register: 409 when email exists', async () => {
    ;(User.findOne as jest.Mock).mockResolvedValue({ id: 'usr-1', email: 'a@b.com' })
    const res = await request(app).post('/api/auth/register').send({ email: 'a@b.com', password: 'pass1234' })
    expect(res.status).toBe(409)
  })

  it('refresh: 401 when invalid token provided', async () => {
    const res = await request(app).post('/api/auth/refresh').send({ refreshToken: 'bad' })
    expect(res.status).toBe(401)
  })

  it('logout: 200 with message', async () => {
    ;(User.findOne as jest.Mock).mockResolvedValue({ id: 'usr-1', save: jest.fn() })
    const res = await request(app).post('/api/auth/logout').send({ userId: 'usr-1' })
    expect(res.status).toBe(200)
    expect(res.body).toEqual(expect.objectContaining({ message: 'Logged out' }))
  })

  it('refresh: 400 when missing token', async () => {
    const res = await request(app).post('/api/auth/refresh').send({})
    expect(res.status).toBe(400)
  })
})
