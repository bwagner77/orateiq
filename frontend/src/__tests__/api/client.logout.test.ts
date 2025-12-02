import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import apiClient, { configureAuth } from '../../../src/api/client'

const STORAGE_KEY = 'orateiq.auth'

describe('apiClient logout branch', () => {
  const replaceSpy = vi.fn()
  const logoutSpy = vi.fn(async () => {})
  let firstCall = true

  beforeEach(() => {
    firstCall = true
    ;(window as any).location = { replace: replaceSpy }
    // Configure auth where refresh rejects (simulate refresh failure)
    configureAuth(
      () => null,
      async () => { throw new Error('refresh failed') },
      async () => { await logoutSpy() }
    )
    // Seed a token so request interceptor adds it and then 401 triggers refresh
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ accessToken: 'expired' }))
  })

  afterEach(() => {
    localStorage.clear()
    vi.restoreAllMocks()
    replaceSpy.mockReset()
    logoutSpy.mockReset()
  })

  it('clears storage, calls logout, and redirects on refresh failure', async () => {
    const adapter = vi.fn(async (config: any) => {
      if (firstCall) {
        firstCall = false
        const err: any = new Error('unauthorized')
        err.config = config
        err.response = { status: 401, statusText: 'Unauthorized', headers: {}, config, data: {} }
        err.isAxiosError = true
        throw err
      }
      return { data: { ok: true }, status: 200, statusText: 'OK', headers: {}, config }
    })

    await expect(apiClient.get('/secure', { adapter: adapter as any })).rejects.toThrow('refresh failed')

    expect(localStorage.getItem(STORAGE_KEY)).toBeNull()
    expect(logoutSpy).toHaveBeenCalledTimes(1)
    expect(replaceSpy).toHaveBeenCalledWith('/login')
    expect(adapter).toHaveBeenCalledTimes(1)
  })
})
