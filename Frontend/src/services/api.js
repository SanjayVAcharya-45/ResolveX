import axios from 'axios';

const API_BASE_URL = 'http://127.0.0.1:8000/api';
const ACCESS_TOKEN_KEY = 'resolvex_access_token';
const REFRESH_TOKEN_KEY = 'resolvex_refresh_token';

let refreshPromise = null;
let sessionExpiredHandler = null;

export function getAccessToken() {
  return localStorage.getItem(ACCESS_TOKEN_KEY);
}

export function getRefreshToken() {
  return localStorage.getItem(REFRESH_TOKEN_KEY);
}

export function setTokens(accessToken, refreshToken) {
  if (accessToken) {
    localStorage.setItem(ACCESS_TOKEN_KEY, accessToken);
  }
  if (refreshToken) {
    localStorage.setItem(REFRESH_TOKEN_KEY, refreshToken);
  }
}

export function clearTokens() {
  localStorage.removeItem(ACCESS_TOKEN_KEY);
  localStorage.removeItem(REFRESH_TOKEN_KEY);
}

export function setOnSessionExpired(handler) {
  sessionExpiredHandler = handler;
}

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use(
  (config) => {
    const accessToken = getAccessToken();
    if (accessToken) {
      config.headers = config.headers || {};
      config.headers.Authorization = `Bearer ${accessToken}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

const AUTH_EXCLUDED_PATHS = ['/users/login/', '/users/refresh/', '/users/register/'];

function isAuthEndpoint(url = '') {
  return AUTH_EXCLUDED_PATHS.some((path) => url.includes(path));
}

async function refreshAccessToken() {
  const refreshToken = getRefreshToken();
  if (!refreshToken) {
    throw new Error('No refresh token available.');
  }

  const response = await axios.post(
    `${API_BASE_URL}/users/refresh/`,
    { refresh: refreshToken },
    {
      headers: {
        'Content-Type': 'application/json',
      },
    }
  );

  const { access, refresh } = response.data;
  if (!access) {
    throw new Error('Refresh endpoint did not return an access token.');
  }

  // Rotation is enabled on the backend; store both newly returned tokens.
  setTokens(access, refresh || refreshToken);
  return access;
}

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    if (
      error.response?.status !== 401 ||
      !originalRequest ||
      originalRequest._retry ||
      isAuthEndpoint(originalRequest.url)
    ) {
      return Promise.reject(error);
    }

    const refreshToken = getRefreshToken();
    if (!refreshToken) {
      clearTokens();
      if (sessionExpiredHandler) {
        sessionExpiredHandler();
      }
      return Promise.reject(error);
    }

    originalRequest._retry = true;

    try {
      if (!refreshPromise) {
        refreshPromise = refreshAccessToken().finally(() => {
          refreshPromise = null;
        });
      }

      const newAccessToken = await refreshPromise;
      originalRequest.headers = originalRequest.headers || {};
      originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;

      return api(originalRequest);
    } catch (refreshError) {
      clearTokens();
      if (sessionExpiredHandler) {
        sessionExpiredHandler();
      }
      return Promise.reject(refreshError);
    }
  }
);

export default api;
