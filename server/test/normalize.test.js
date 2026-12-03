import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeQuote, normalizeMetrics, normalizeNews, normalizeSearch } from '../src/providers/finnhub.js';
import { normalizeSeries } from '../src/providers/twelvedata.js';
import { ApiError } from '../src/lib/errors.js';

test('quote: maps fields and treats all-zero response as unknown symbol', () => {
  const q = normalizeQuote({ c: 190.5, d: 1.5, dp: 0.79, h: 191, l: 188, o: 189, pc: 189, t: 1700000000 });
  assert.equal(q.price, 190.5);
  assert.equal(q.changePercent, 0.79);
  assert.equal(q.asOf, '2023-11-14T22:13:20.000Z');
  assert.equal(normalizeQuote({ c: 0, d: null, dp: null, h: 0, l: 0, o: 0, pc: 0, t: 0 }), null);
});

test('metrics: converts millions and falls back between P/E fields', () => {
  const m = normalizeMetrics({ metric: { marketCapitalization: 3000000, peBasicExclExtraTTM: 30.2, '52WeekHigh': 200 } });
  assert.equal(m.marketCap, 3e12);
  assert.equal(m.peRatio, 30.2);
  assert.equal(m.week52High, 200);
  assert.equal(m.beta, null);
});

test('news: drops non-https and duplicate headlines, newest first, capped', () => {
  const items = [
    { headline: 'A', url: 'https://x/a', datetime: 1 },
    { headline: 'B', url: 'https://x/b', datetime: 3 },
    { headline: 'B', url: 'https://x/b2', datetime: 2 },
    { headline: 'C', url: 'javascript:alert(1)', datetime: 4 },
  ];
  assert.deepEqual(normalizeNews(items).map((n) => n.headline), ['B', 'A']);
  assert.equal(normalizeNews(Array.from({ length: 20 }, (_, i) => ({ headline: `h${i}`, url: 'https://x' }))).length, 8);
});

test('search: keeps US stocks and ETFs only', () => {
  const r = normalizeSearch({ result: [
    { symbol: 'AAPL', description: 'APPLE INC', type: 'Common Stock' },
    { symbol: 'AAPL.MX', description: 'APPLE INC', type: 'Common Stock' },
    { symbol: 'APC:DE', description: 'APPLE INC', type: 'Common Stock' },
    { symbol: 'AAPLW', description: 'warrant', type: 'Warrant' },
  ] });
  assert.deepEqual(r.map((s) => s.symbol), ['AAPL', 'AAPL.MX']);
});

test('series: numbers, oldest first; unknown symbol -> null; rate limit -> 429', () => {
  const bars = normalizeSeries({ status: 'ok', values: [
    { datetime: '2026-12-01', open: '2', high: '3', low: '1', close: '2.5', volume: '100' },
    { datetime: '2026-11-28', open: '1', high: '2', low: '1', close: '1.5', volume: '90' },
  ] });
  assert.deepEqual(bars.map((b) => b.time), ['2026-11-28', '2026-12-01']);
  assert.equal(bars[1].close, 2.5);
  assert.equal(normalizeSeries({ status: 'error', code: 400, message: 'symbol not found' }), null);
  assert.throws(() => normalizeSeries({ status: 'error', code: 429 }), (e) => e instanceof ApiError && e.status === 429);
});
