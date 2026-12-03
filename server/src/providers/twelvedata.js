import { fetchJson } from '../lib/http.js';
import { ApiError } from '../lib/errors.js';
import { MINUTE, HOUR } from '../lib/cache.js';

const BASE = 'https://api.twelvedata.com';

// How each chart range maps to a bar size and bar count.
export const RANGE_SPEC = {
  '1D': { interval: '5min', outputsize: 78, ttl: 2 * MINUTE },
  '1W': { interval: '30min', outputsize: 65, ttl: 5 * MINUTE },
  '1M': { interval: '1day', outputsize: 22, ttl: HOUR },
  '6M': { interval: '1day', outputsize: 126, ttl: HOUR },
  '1Y': { interval: '1day', outputsize: 252, ttl: HOUR },
  '5Y': { interval: '1week', outputsize: 260, ttl: 6 * HOUR },
};

// Twelve Data sends numbers as strings, newest bar first.
// We return numbers, oldest first, which is what charts and models want.
export function normalizeSeries(data) {
  if (data?.status === 'error') {
    if (data.code === 400 || data.code === 404) return null; // unknown symbol
    if (data.code === 429) throw new ApiError(429, 'Twelve Data rate limit reached, try again shortly');
    throw new ApiError(502, `Twelve Data error: ${data.message ?? 'unknown'}`);
  }
  const values = Array.isArray(data?.values) ? data.values : [];
  return values
    .map((v) => ({
      time: v.datetime,
      open: Number(v.open),
      high: Number(v.high),
      low: Number(v.low),
      close: Number(v.close),
      volume: v.volume === undefined ? null : Number(v.volume),
    }))
    .filter((b) => Number.isFinite(b.close))
    .reverse();
}

export function createTwelveData({ apiKey, cache, fetchImpl = fetch }) {
  const series = (symbol, interval, outputsize, ttl) =>
    cache.wrap(`td:${symbol}:${interval}:${outputsize}`, ttl, async () => {
      const params = new URLSearchParams({ symbol, interval, outputsize: String(outputsize), apikey: apiKey });
      return normalizeSeries(await fetchJson(`${BASE}/time_series?${params}`, { provider: 'Twelve Data', fetchImpl }));
    });

  return {
    // Bars for the price chart.
    history: (symbol, range) => {
      const s = RANGE_SPEC[range];
      return series(symbol, s.interval, s.outputsize, s.ttl);
    },
    // Long daily history for the ML service to train on (~8 years).
    dailyHistory: (symbol, outputsize = 2000) => series(symbol, '1day', outputsize, 6 * HOUR),
  };
}
