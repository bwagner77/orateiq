import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import apiClient, { configureAuth } from '../api/client';

type User = { id: string; email: string } | null;

type AuthContextValue = {
  user: User;
  accessToken: string | null;
  isAuthenticated: boolean;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshToken: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

const STORAGE_KEY = 'orateiq.auth';

function decodeJwt<T = any>(token: string): T | null {
  try {
    const [, payload] = token.split('.');
    const json = atob(payload.replace(/-/g, '+').replace(/_/g, '/'));
    return JSON.parse(decodeURIComponent(escape(json)));
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [refreshTok, setRefreshTok] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const refreshTimer = useRef<number | null>(null);

  const persist = useCallback((u: User, at: string | null, rt: string | null) => {
    setUser(u);
    setAccessToken(at);
    setRefreshTok(rt);
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ user: u, accessToken: at, refreshToken: rt }));
    }
  }, []);

  const clear = useCallback(() => {
    setUser(null);
    setAccessToken(null);
    setRefreshTok(null);
    if (typeof localStorage !== 'undefined') localStorage.removeItem(STORAGE_KEY);
  }, []);

  const scheduleRefresh = useCallback((token: string | null) => {
    if (refreshTimer.current) window.clearTimeout(refreshTimer.current);
    if (!token) return;
    const decoded: any = decodeJwt(token);
    if (!decoded?.exp) return;
    const expMs = decoded.exp * 1000;
    const now = Date.now();
    // refresh 2 minutes before expiry, min delay 15s
    const delay = Math.max(15000, expMs - now - 120000);
    refreshTimer.current = window.setTimeout(() => {
      void doRefresh();
    }, delay) as unknown as number;
  }, []);

  const doRefresh = useCallback(async () => {
    if (!refreshTok) throw new Error('No refresh token');
    const resp = await apiClient.post('/api/auth/refresh', { refreshToken: refreshTok });
    const { accessToken: newAt, refreshToken: newRt } = resp.data;
    persist(user, newAt, newRt);
    scheduleRefresh(newAt);
  }, [persist, refreshTok, scheduleRefresh, user]);

  const login = useCallback(async (email: string, password: string) => {
    const resp = await apiClient.post('/api/auth/login', { email, password });
    const { accessToken: at, refreshToken: rt, user: u } = resp.data;
    persist(u, at, rt);
    scheduleRefresh(at);
  }, [persist, scheduleRefresh]);

  const register = useCallback(async (email: string, password: string) => {
    // Perform register then login to obtain tokens; persist immediately
    await apiClient.post('/api/auth/register', { email, password });
    await login(email, password);
  }, [login]);

  const logout = useCallback(async () => {
    try {
      if (user?.id) await apiClient.post('/api/auth/logout', { userId: user.id });
    } catch { /* ignore */ }
    clear();
  }, [clear, user]);

  // Load persisted
  useEffect(() => {
    try {
      if (typeof localStorage !== 'undefined') {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          setUser(parsed.user);
          setAccessToken(parsed.accessToken);
          setRefreshTok(parsed.refreshToken);
          scheduleRefresh(parsed.accessToken);
        }
      }
    } catch {}
    setLoading(false);
  }, [scheduleRefresh]);

  // Configure api client to attach/refresh tokens
  useEffect(() => {
    configureAuth(
      () => accessToken,
      async () => { await doRefresh(); return accessToken; },
      async () => { await logout(); }
    );
  }, [accessToken, doRefresh, logout]);

  const value = useMemo<AuthContextValue>(() => ({
    user,
    accessToken,
    isAuthenticated: !!accessToken,
    loading,
    login,
    register,
    logout,
    refreshToken: doRefresh,
  }), [accessToken, doRefresh, loading, login, logout, register, user]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
