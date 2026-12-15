const rawBaseUrl = import.meta.env.VITE_API_BASE_URL;

export const API_BASE_URL = (
  rawBaseUrl === undefined ? 'http://localhost:8000' : rawBaseUrl
).replace(/\/$/, '');

export const TOKEN_STORAGE_KEY = 'pharmacomply_token';

export function apiUrl(path: string): string {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return `${API_BASE_URL}${normalizedPath}`;
}

export function getAuthHeaders(): HeadersInit {
  const token = localStorage.getItem(TOKEN_STORAGE_KEY);
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export function clearSessionAndRedirect(): void {
  localStorage.removeItem(TOKEN_STORAGE_KEY);
  window.location.assign('/');
}

export async function apiFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers);
  const token = localStorage.getItem(TOKEN_STORAGE_KEY);
  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const response = await fetch(apiUrl(path), {
    ...init,
    headers,
  });

  if (response.status === 401 && path !== '/api/auth/login') {
    clearSessionAndRedirect();
  }

  return response;
}
