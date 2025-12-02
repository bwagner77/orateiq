import { describe, it, expect, vi } from 'vitest';
import apiClient, { configureAuth } from '../../api/client';
import type { InternalAxiosRequestConfig } from 'axios';

describe('api client', () => {
  it('adds Authorization header from localStorage when present', async () => {
    localStorage.setItem('orateiq.auth', JSON.stringify({ accessToken: 'token123' }));
    const cfg: InternalAxiosRequestConfig = { headers: {}, url: '/x', method: 'get' } as any;
    const fulfilled = (apiClient.interceptors.request as any).handlers[0].fulfilled;
    const out = fulfilled(cfg);
    expect(out.headers.Authorization).toBe('Bearer token123');
    expect(out.headers['X-Correlation-Id']).toBeTruthy();
  });

  it('falls back to token getter when storage empty', () => {
    localStorage.removeItem('orateiq.auth');
    configureAuth(() => 'abc', async () => 'def', async () => {});
    const cfg: InternalAxiosRequestConfig = { headers: {}, url: '/y', method: 'get' } as any;
    const fulfilled = (apiClient.interceptors.request as any).handlers[0].fulfilled;
    const out = fulfilled(cfg);
    expect(out.headers.Authorization).toBe('Bearer abc');
  });
});
