import axios from 'axios';

const resolvedBaseUrl =
  (import.meta.env.VITE_API_BASE_URL && import.meta.env.VITE_API_BASE_URL.trim()) ||
  (typeof window !== 'undefined' && window.location.hostname.endsWith('.vercel.app')
    ? 'https://trust-vault-0527.onrender.com/api'
    : '/api');

const api = axios.create({
  baseURL: resolvedBaseUrl,
  withCredentials: true,
  timeout: 60000,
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

async function requestWithCsrf(configBuilder) {
  const token = await fetchCsrfToken();
  try {
    return await api.request(configBuilder(token));
  } catch (error) {
    if (error?.response?.status === 403) {
      const freshToken = await fetchCsrfToken(true);
      return await api.request(configBuilder(freshToken));
    }
    throw error;
  }
}

export async function extractErrorMessage(
  error,
  fallbackMessage = 'Something went wrong. Please try again.'
) {
  if (error?.response?.data instanceof Blob) {
    try {
      const text = await error.response.data.text();
      const parsed = JSON.parse(text);
      if (parsed?.error) {
        return parsed.error;
      }
    } catch {
      // Fallback if blob is not JSON
    }
  }
  if (error?.response?.data?.error) {
    return error.response.data.error;
  }
  if (error?.message === 'Network Error') {
    return 'Unable to reach the TrustVault server. Please verify the backend is running.';
  }
  return fallbackMessage;
}

export function extractSyncErrorMessage(
  error,
  fallbackMessage = 'Something went wrong. Please try again.'
) {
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
  const response = await requestWithCsrf((token) => ({
    method: 'POST',
    url: '/auth/register',
    data: { fullName, email, password, confirmPassword },
    headers: { 'X-CSRF-Token': token },
  }));
  if (response.data?.csrfToken) {
    cachedCsrfToken = response.data.csrfToken;
  }
  return response.data.user;
}

export async function loginUser({ email, password }) {
  const response = await requestWithCsrf((token) => ({
    method: 'POST',
    url: '/auth/login',
    data: { email, password },
    headers: { 'X-CSRF-Token': token },
  }));
  if (response.data?.csrfToken) {
    cachedCsrfToken = response.data.csrfToken;
  }
  return response.data.user;
}

export async function logoutUser() {
  try {
    const response = await requestWithCsrf((token) => ({
      method: 'POST',
      url: '/auth/logout',
      data: {},
      headers: { 'X-CSRF-Token': token },
    }));
    return response.data;
  } finally {
    cachedCsrfToken = null;
  }
}

export async function listDocuments({ page = 1, limit = 8, sort = 'newest' } = {}) {
  const response = await api.get('/documents', {
    params: { page, limit, sort },
  });
  return response.data;
}

export async function fetchMyAuditActivity({ page = 1, limit = 15 } = {}) {
  const response = await api.get('/audit/my-activity', {
    params: { page, limit },
  });
  return response.data;
}

export async function verifyAuditChainAdmin() {
  const response = await api.get('/audit/verify');
  return response.data;
}

export async function uploadDocument({ file, description = '', onUploadProgress }) {
  const formData = new FormData();
  formData.append('file', file);
  if (description && description.trim()) {
    formData.append('description', description.trim());
  }

  const response = await requestWithCsrf((token) => ({
    method: 'POST',
    url: '/documents/upload',
    data: formData,
    headers: {
      'Content-Type': undefined,
      'X-CSRF-Token': token,
    },
    onUploadProgress,
  }));

  return response.data.document;
}

export async function fetchDocumentPreviewBlob(documentId) {
  const response = await api.get(`/documents/${documentId}/view`, {
    responseType: 'blob',
  });
  return response.data;
}

export async function downloadDocumentBlob(documentId) {
  const response = await api.get(`/documents/${documentId}/download`, {
    responseType: 'blob',
  });
  return response.data;
}

export async function deleteDocument(documentId) {
  const response = await requestWithCsrf((token) => ({
    method: 'DELETE',
    url: `/documents/${documentId}`,
    headers: { 'X-CSRF-Token': token },
  }));
  return response.data;
}

export async function shareDocument({ documentId, email, permission }) {
  const response = await requestWithCsrf((token) => ({
    method: 'POST',
    url: `/documents/${documentId}/share`,
    data: { email, permission },
    headers: { 'X-CSRF-Token': token },
  }));
  return response.data.share;
}

export async function listSharedWithMe({ page = 1, limit = 10 } = {}) {
  const response = await api.get('/documents/shared-with-me', {
    params: { page, limit },
  });
  return response.data;
}

export async function listMyShares({ page = 1, limit = 20, status } = {}) {
  const params = { page, limit };
  if (status) params.status = status;
  const response = await api.get('/documents/my-shares', { params });
  return response.data;
}

export async function updateSharePermission({ documentId, shareId, permission }) {
  const response = await requestWithCsrf((token) => ({
    method: 'PATCH',
    url: `/documents/${documentId}/share/${shareId}`,
    data: { permission },
    headers: { 'X-CSRF-Token': token },
  }));
  return response.data.share;
}

export async function revokeShare({ documentId, shareId }) {
  const response = await requestWithCsrf((token) => ({
    method: 'DELETE',
    url: `/documents/${documentId}/share/${shareId}`,
    headers: { 'X-CSRF-Token': token },
  }));
  return response.data;
}

// Phase 4: Audit Trail, Activity Monitoring & Security Verification APIs
export async function fetchAuditLogs(params = {}) {
  const response = await api.get('/audit-logs', { params });
  return response.data;
}

export async function fetchAuditSummary(params = {}) {
  const response = await api.get('/audit-logs/summary', { params });
  return response.data;
}

export async function fetchAuditLogDetail(eventObjectId) {
  const response = await api.get(`/audit-logs/${eventObjectId}`);
  return response.data;
}

export async function verifyAuditLogsChain() {
  const response = await api.get('/audit-logs/verify');
  return response.data;
}

export async function verifyScopedAuditLogsChain() {
  const response = await api.get('/audit-logs/verify-scoped');
  return response.data;
}

export async function exportAuditLogsCsv(params = {}) {
  const response = await api.get('/audit-logs/export', {
    params,
    responseType: 'blob',
  });
  return response.data;
}

// Phase 5: Security Testing & Vulnerability Assessment APIs
export async function fetchLatestSecurityScan() {
  const response = await api.get('/security/reports/latest');
  return response.data;
}

export async function fetchSecurityScanById(scanId) {
  const response = await api.get(`/security/reports/${scanId}`);
  return response.data;
}

export async function runSecurityAssessmentScan() {
  const response = await requestWithCsrf((token) => ({
    method: 'POST',
    url: '/security/scan',
    data: {},
    headers: { 'X-CSRF-Token': token },
  }));
  return response.data;
}

export async function fetchSecurityReportMarkdown() {
  const response = await api.get('/security/report-markdown');
  return response.data;
}

export async function downloadSecurityReportMarkdown() {
  const response = await api.get('/security/report-markdown', {
    params: { download: 'true' },
    responseType: 'blob',
  });
  return response.data;
}

export default api;
