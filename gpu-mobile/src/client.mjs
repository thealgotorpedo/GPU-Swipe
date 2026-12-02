export class ApiError extends Error {
  constructor(message, status) { super(message); this.name = 'ApiError'; this.status = status; }
}
export function normalizeBase(value) {
  const raw = (value || '').trim().replace(/\/+$/, '');
  if (!raw) throw new Error('Set EXPO_PUBLIC_API_URL in .env to your backend origin (without /api).');
  let url;
  try { url = new URL(raw); } catch { throw new Error('The API URL must be a full HTTPS URL.'); }
  if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password || url.search || url.hash || url.pathname !== '/') throw new Error('Use the API origin without /api, credentials, query, or path.');
  return url.origin;
}
export function createClient({ baseUrl, getToken, fetcher = globalThis.fetch, timeoutMs = 20000 }) {
  return async (path, method = 'GET', body, authenticated = true) => {
    const base = normalizeBase(baseUrl);
    const token = authenticated ? await getToken() : null;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetcher(`${base}/api/${path.replace(/^\/+/, '')}`, {
        method, signal: controller.signal,
        headers: { Accept: 'application/json', ...(body === undefined ? {} : { 'Content-Type': 'application/json' }), ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      });
      if (response.status === 204) return null;
      const text = await response.text();
      let data;
      try { data = text ? JSON.parse(text) : null; }
      catch { throw new ApiError(`Server returned an unexpected response (${response.status}). Check the API URL and proxy.`, response.status); }
      if (!response.ok) throw new ApiError(data?.error || `Request failed (${response.status})`, response.status);
      return data;
    } catch (error) {
      if (error instanceof ApiError) throw error;
      throw new Error('Could not reach the API. Check your connection and API URL, then retry.');
    } finally { clearTimeout(timer); }
  };
}
