const API_BASE = '/api';

export function getToken() {
  return localStorage.getItem('universe_token');
}

export function setAuthSession(token, user) {
  localStorage.setItem('universe_token', token);
  localStorage.setItem('universe_user', JSON.stringify(user));
}

export function clearAuthSession() {
  localStorage.removeItem('universe_token');
  localStorage.removeItem('universe_user');
}

export function getStoredUser() {
  try {
    const raw = localStorage.getItem('universe_user');
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

async function request(path, options = {}) {
  const token = getToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401) {
      clearAuthSession();
    }
    throw new Error(data.detail || `Request failed (${res.status})`);
  }
  return data;
}

export const api = {
  getSecurityQuestions: () => request('/auth/security-questions'),
  signup: (payload) =>
    request('/auth/signup', { method: 'POST', body: JSON.stringify(payload) }),
  login: (payload) =>
    request('/auth/login', { method: 'POST', body: JSON.stringify(payload) }),
  lookupSecurityQuestion: (email) =>
    request('/auth/security-question', {
      method: 'POST',
      body: JSON.stringify({ email }),
    }),
  resetPassword: (payload) =>
    request('/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getMe: () => request('/auth/me'),
  getDashboard: (department) =>
    request(
      department && department !== 'All'
        ? `/dashboard?department=${encodeURIComponent(department)}`
        : '/dashboard'
    ),
  getSchema: () => request('/schema'),
  getSuggestions: () => request('/agent/suggestions'),
  queryAgent: (question, session_id = 'default') =>
    request('/agent/query', {
      method: 'POST',
      body: JSON.stringify({ question, session_id }),
    }),
  getSessions: () => request('/agent/sessions'),
  deleteSession: (session_id) =>
    request(`/agent/sessions/${encodeURIComponent(session_id)}`, { method: 'DELETE' }),
  getHistory: (session_id) =>
    request(`/agent/history${session_id ? `?session_id=${encodeURIComponent(session_id)}` : ''}`),
  clearHistory: () => request('/agent/history', { method: 'DELETE' }),
};
