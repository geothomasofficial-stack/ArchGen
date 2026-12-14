import axios from 'axios';

export const TOKEN_STORAGE_KEY = 'archgen3d_token';

const apiClient = axios.create({
  baseURL: '/api',
  headers: {
    'Content-Type': 'application/json',
  },
});

apiClient.interceptors.request.use((config) => {
  try {
    const token = localStorage.getItem(TOKEN_STORAGE_KEY);
    if (token && !config.headers?.Authorization) {
      config.headers = config.headers || {};
      config.headers.Authorization = `Bearer ${token}`;
    }
  } catch {
    // Ignore storage access errors in restricted environments
  }
  return config;
});

export function getApiErrorMessage(err, fallback = 'Request failed.') {
  return err?.response?.data?.error || err?.message || fallback;
}

export default apiClient;
