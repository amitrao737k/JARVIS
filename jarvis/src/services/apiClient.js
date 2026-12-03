// [JARVIS-V2-MEMORY-EDGE]: Remote-safe API base URL helper avoiding ERR_CONNECTION_REFUSED on localhost:5001 when deployed remotely
export function resolveApiBaseUrl() {
  const envUrl = import.meta.env?.VITE_API_URL?.trim();
  if (envUrl) return envUrl.replace(/\/$/, '');

  if (typeof window !== 'undefined') {
    const host = window.location.hostname;
    if (host === 'localhost' || host === '127.0.0.1') {
      return 'http://localhost:5001';
    }
  }

  return '';
}

export const API_BASE_URL = resolveApiBaseUrl();

export function apiUrl(path = '') {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return `${API_BASE_URL}${normalizedPath}`;
}
