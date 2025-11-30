import axios from 'axios';

const baseURL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000';

const apiClient = axios.create({ baseURL });

apiClient.interceptors.request.use((config) => {
  const token = typeof localStorage !== 'undefined' ? localStorage.getItem('authToken') : null;
  if (token && !config.headers?.Authorization) {
    config.headers = { ...(config.headers || {}), Authorization: `Bearer ${token}` };
  }
  const cid = (Math.random().toString(36).slice(2) + Date.now().toString(36)).slice(0, 16);
  config.headers = { ...(config.headers || {}), 'X-Correlation-Id': cid };
  return config;
});

export default apiClient;
