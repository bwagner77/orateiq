import axios, { AxiosError, InternalAxiosRequestConfig } from 'axios';

const baseURL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000';

const apiClient = axios.create({ baseURL });

let getAccessToken: (() => string | null) | null = null;
let refreshTokens: (() => Promise<string | null | void>) | null = null;
let performLogout: (() => Promise<void>) | null = null;

export function configureAuth(
  getTokenFn: () => string | null,
  refreshFn: () => Promise<string | null | void>,
  logoutFn: () => Promise<void>
) {
  getAccessToken = getTokenFn;
  refreshTokens = refreshFn;
  performLogout = logoutFn;
}

apiClient.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  const token = getAccessToken ? getAccessToken() : null;
  if (token && !config.headers?.Authorization) {
    config.headers = { ...(config.headers || {}), Authorization: `Bearer ${token}` } as any;
  }
  const cid = (Math.random().toString(36).slice(2) + Date.now().toString(36)).slice(0, 16);
  config.headers = { ...(config.headers || {}), 'X-Correlation-Id': cid } as any;
  return config;
});

let isRefreshing = false;
let pendingQueue: Array<{ resolve: (v?: any) => void; reject: (e: any) => void }> = [];

function processQueue(error: any, token: string | null) {
  pendingQueue.forEach(p => (error ? p.reject(error) : p.resolve(token)));
  pendingQueue = [];
}

apiClient.interceptors.response.use(
  (resp) => resp,
  async (error: AxiosError) => {
    const original = error.config as any;
    const status = error.response?.status;
    if (status === 401 && !original?._retry && refreshTokens) {
      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          pendingQueue.push({ resolve, reject });
        })
          .then(() => {
            original._retry = true;
            return apiClient(original);
          })
          .catch((err) => Promise.reject(err));
      }
      original._retry = true;
      isRefreshing = true;
      try {
        const newToken = await refreshTokens();
        processQueue(null, (newToken as any) || null);
        return apiClient(original);
      } catch (e) {
        processQueue(e, null);
        if (performLogout) await performLogout();
        return Promise.reject(e);
      } finally {
        isRefreshing = false;
      }
    }
    return Promise.reject(error);
  }
);

export default apiClient;
