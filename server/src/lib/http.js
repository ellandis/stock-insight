import { ApiError } from './errors.js';

// fetch() with a timeout that turns provider failures into ApiErrors.
export async function fetchJson(url, { headers = {}, timeoutMs = 10000, provider = 'provider', fetchImpl = fetch } = {}) {
  let res;
  try {
    res = await fetchImpl(url, { headers, signal: AbortSignal.timeout(timeoutMs) });
  } catch (err) {
    const timedOut = err?.name === 'TimeoutError' || err?.name === 'AbortError';
    throw new ApiError(502, timedOut ? `${provider} timed out` : `${provider} unreachable`);
  }

  if (res.status === 429) throw new ApiError(429, `${provider} rate limit reached, try again shortly`);
  if (res.status === 401 || res.status === 403) throw new ApiError(502, `${provider} rejected the API key`);
  if (!res.ok) throw new ApiError(502, `${provider} returned HTTP ${res.status}`);

  try {
    return await res.json();
  } catch {
    throw new ApiError(502, `${provider} returned invalid JSON`);
  }
}
