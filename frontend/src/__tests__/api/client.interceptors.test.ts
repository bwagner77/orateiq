import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import apiClient, { configureAuth } from '../../../src/api/client'

const STORAGE_KEY = 'orateiq.auth'

function setToken(token: string | null) {
  if (token) localStorage.setItem(STORAGE_KEY, JSON.stringify({ accessToken: token }))
  else localStorage.removeItem(STORAGE_KEY)
}

describe('apiClient interceptors', () => {
  const replaceSpy = vi.fn()
  let firstCall = true

  beforeEach(() => {
    setToken(null)
    firstCall = true
    ;(window as any).location = { replace: replaceSpy }
    configureAuth(
      () => null,
      async () => {
        // simulate refresh storing token
        setToken('refreshed')
        return 'refreshed'
      },
      async () => {
        // logout noop for test
      }
    )
  })

  afterEach(() => {
    localStorage.clear()
    vi.restoreAllMocks()
  })

  it('adds Authorization and correlation headers from localStorage', async () => {
    setToken('abc')
    const adapter = vi.fn(async (config: any) => {
      expect(config.headers?.Authorization).toBe('Bearer abc')
      expect(config.headers?.['X-Correlation-Id']).toBeTruthy()
      return { data: { ok: true }, status: 200, statusText: 'OK', headers: {}, config }
    })
    const resp = await apiClient.get('/ping', { adapter: adapter as any })
    expect(resp.status).toBe(200)
    expect(adapter).toHaveBeenCalled()
  })

  it('retries once on 401 and uses refreshTokens', async () => {
    setToken(null)
    const adapter = vi.fn(async (config: any) => {
      if (firstCall) {
        firstCall = false
        const err: any = new Error('unauthorized')
        err.config = config
        err.response = { status: 401, statusText: 'Unauthorized', headers: {}, config, data: {} }
        err.isAxiosError = true
        throw err
      }
      // on retry after refresh
      expect(localStorage.getItem(STORAGE_KEY)).toContain('refreshed')
      return { data: { ok: true }, status: 200, statusText: 'OK', headers: {}, config }
    })
    const resp = await apiClient.get('/secure', { adapter: adapter as any })
    expect(resp.status).toBe(200)
    expect(adapter).toHaveBeenCalledTimes(2)
  })
})
