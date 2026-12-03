import { fetchJson } from '../lib/http.js';
import { ApiError } from '../lib/errors.js';
import { SECOND, MINUTE, HOUR } from '../lib/cache.js';

const BASE = 'https://finnhub.io/api/v1';

const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const isoDate = (d) => d.toISOString().slice(0, 10);

// ---- Pure normalizers (unit tested) ----

export function normalizeQuote(q) {
  // Finnhub answers unknown symbols with zeros rather than a 404.
  if (!q || (!q.c && !q.pc)) return null;
  return {
    price: num(q.c),
    change: num(q.d),
    changePercent: num(q.dp),
    open: num(q.o),
    high: num(q.h),
    low: num(q.l),
    prevClose: num(q.pc),
    asOf: q.t ? new Date(q.t * 1000).toISOString() : null,
  };
}

export function normalizeProfile(p) {
  if (!p || !p.ticker) return null;
  return {
    name: p.name ?? null,
    exchange: p.exchange ?? null,
    currency: p.currency ?? 'USD',
    industry: p.finnhubIndustry ?? null,
    country: p.country ?? null,
    logo: p.logo || null,
    website: p.weburl || null,
    ipo: p.ipo || null,
  };
}

export function normalizeMetrics(m) {
  const x = m?.metric ?? {};
  const millions = (v) => (num(v) === null ? null : v * 1e6);
  return {
    marketCap: millions(x.marketCapitalization),
    peRatio: num(x.peTTM) ?? num(x.peBasicExclExtraTTM),
    eps: num(x.epsTTM) ?? num(x.epsBasicExclExtraItemsTTM),
    week52High: num(x['52WeekHigh']),
    week52Low: num(x['52WeekLow']),
    dividendYield: num(x.dividendYieldIndicatedAnnual), // percent
    beta: num(x.beta),
    avgVolume10d: millions(x['10DayAverageTradingVolume']),
  };
}

export function normalizeNews(items, limit = 8) {
  if (!Array.isArray(items)) return [];
  const seen = new Set();
  return items
    .filter((n) => n?.headline && n?.url?.startsWith('https://'))
    .filter((n) => (seen.has(n.headline) ? false : seen.add(n.headline)))
    .sort((a, b) => (b.datetime ?? 0) - (a.datetime ?? 0))
    .slice(0, limit)
    .map((n) => ({
      headline: n.headline,
      source: n.source ?? null,
      url: n.url,
      summary: n.summary ? n.summary.slice(0, 280) : null,
      publishedAt: n.datetime ? new Date(n.datetime * 1000).toISOString() : null,
    }));
}

export function normalizeSearch(r, limit = 10) {
  return (r?.result ?? [])
    .filter((s) => s.type === 'Common Stock' || s.type === 'ETP' || s.type === 'ADR')
    .filter((s) => !s.symbol.includes(':')) // US listings only for now
    .slice(0, limit)
    .map((s) => ({ symbol: s.symbol, name: s.description, type: s.type }));
}

// ---- Provider ----

export function createFinnhub({ apiKey, cache, fetchImpl = fetch }) {
  const get = (path, params) => {
    const url = `${BASE}${path}?${new URLSearchParams(params)}`;
    return fetchJson(url, { headers: { 'X-Finnhub-Token': apiKey }, provider: 'Finnhub', fetchImpl });
  };

  return {
    quote: (symbol) =>
      cache.wrap(`fh:quote:${symbol}`, 30 * SECOND, async () => normalizeQuote(await get('/quote', { symbol }))),

    profile: (symbol) =>
      cache.wrap(`fh:profile:${symbol}`, 24 * HOUR, async () => normalizeProfile(await get('/stock/profile2', { symbol }))),

    metrics: (symbol) =>
      cache.wrap(`fh:metrics:${symbol}`, 6 * HOUR, async () =>
        normalizeMetrics(await get('/stock/metric', { symbol, metric: 'all' })),
      ),

    news: (symbol, days = 7) =>
      cache.wrap(`fh:news:${symbol}`, 15 * MINUTE, async () => {
        const to = new Date();
        const from = new Date(to.getTime() - days * 24 * HOUR);
        return normalizeNews(await get('/company-news', { symbol, from: isoDate(from), to: isoDate(to) }));
      }),

    search: (q) => {
      const query = String(q ?? '').trim().slice(0, 40);
      if (!query) throw new ApiError(400, 'Search query is required');
      return cache.wrap(`fh:search:${query.toLowerCase()}`, HOUR, async () =>
        normalizeSearch(await get('/search', { q: query })),
      );
    },
  };
}
