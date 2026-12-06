import axios from 'axios';

const api = axios.create({
  baseURL: '/api',
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

let cachedCsrfToken = null;
let pendingCsrfPromise = null;

export async function fetchCsrfToken(forceRefresh = false) {
  if (cachedCsrfToken && !forceRefresh) {
    return cachedCsrfToken;
  }

  if (pendingCsrfPromise && !forceRefresh) {
    return pendingCsrfPromise;
  }

  pendingCsrfPromise = api
    .get('/auth/csrf')
    .then((res) => {
      cachedCsrfToken = res.data.csrfToken;
      return cachedCsrfToken;
    })
    .finally(() => {
      pendingCsrfPromise = null;
    });

  return pendingCsrfPromise;
}

async function postWithCsrf(url, payload) {
  const token = await fetchCsrfToken();
  try {
    const response = await api.post(url, payload, {
      headers: {
        'X-CSRF-Token': token,
      },
    });
    return response;
  } catch (error) {
    if (error?.response?.status === 403) {
      const freshToken = await fetchCsrfToken(true);
      const retryResponse = await api.post(url, payload, {
        headers: {
          'X-CSRF-Token': freshToken,
        },
      });
      return retryResponse;
    }
    throw error;
  }
}

export function extractErrorMessage(error, fallbackMessage = 'Something went wrong. Please try again.') {
  if (error?.response?.data?.error) {
    return error.response.data.error;
  }
  if (error?.message === 'Network Error') {
    return 'Unable to reach the TrustVault server. Please verify the backend is running.';
  }
  return fallbackMessage;
}

export async function checkHealth() {
  const response = await api.get('/health');
  return response.data;
}

export async function fetchCurrentUser() {
  const response = await api.get('/auth/me');
  return response.data.user;
}

export async function registerUser({ fullName, email, password, confirmPassword }) {
  const response = await postWithCsrf('/auth/register', {
    fullName,
    email,
    password,
    confirmPassword,
  });
  if (response.data?.csrfToken) {
    cachedCsrfToken = response.data.csrfToken;
  }
  return response.data.user;
}

export async function loginUser({ email, password }) {
  const response = await postWithCsrf('/auth/login', {
    email,
    password,
  });
  if (response.data?.csrfToken) {
    cachedCsrfToken = response.data.csrfToken;
  }
  return response.data.user;
}

export async function logoutUser() {
  try {
    const response = await postWithCsrf('/auth/logout', {});
    return response.data;
  } finally {
    cachedCsrfToken = null;
  }
}

export default api;

