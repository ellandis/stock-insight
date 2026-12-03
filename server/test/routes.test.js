import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.js';
import { ApiError } from '../src/lib/errors.js';

// Fake providers so the routes run without network or API keys.
const finnhub = {
  quote: async (s) => (s === 'AAPL' ? { price: 190, change: 1, changePercent: 0.5 } : null),
  profile: async () => ({ name: 'Apple Inc', exchange: 'NASDAQ' }),
  metrics: async () => { throw new ApiError(502, 'down'); },
  news: async () => [{ headline: 'Hi', url: 'https://x' }],
  search: async (q) => [{ symbol: 'AAPL', name: `match ${q}` }],
};
const twelveData = {
  history: async (s, range) => (s === 'AAPL' ? [{ time: '2026-12-01', close: 190 }] : null),
};

let server, base;
before(async () => {
  server = createApp({ finnhub, twelveData, corsOrigin: '*' }).listen(0);
  await new Promise((r) => server.once('listening', r));
  base = `http://localhost:${server.address().port}/api`;
});
after(() => server.close());

const get = async (path) => {
  const res = await fetch(base + path);
  return { status: res.status, body: await res.json() };
};

test('summary merges quote + profile and survives a stats failure', async () => {
  const { status, body } = await get('/stocks/aapl/summary');
  assert.equal(status, 200);
  assert.equal(body.symbol, 'AAPL');
  assert.equal(body.name, 'Apple Inc');
  assert.equal(body.quote.price, 190);
  assert.equal(body.stats, null);
  assert.deepEqual(body.warnings, ['Key stats unavailable']);
});

test('unknown symbol -> 404, bad symbol -> 400', async () => {
  assert.equal((await get('/stocks/ZZZZ/summary')).status, 404);
  assert.equal((await get('/stocks/%3Cscript%3E/summary')).status, 400);
});

test('history validates range', async () => {
  assert.equal((await get('/stocks/AAPL/history?range=1Y')).body.bars.length, 1);
  assert.equal((await get('/stocks/AAPL/history?range=10Y')).status, 400);
  assert.equal((await get('/stocks/NOPE/history')).status, 404);
});

test('news and search', async () => {
  assert.equal((await get('/stocks/AAPL/news')).body.articles.length, 1);
  assert.equal((await get('/search?q=apple')).body.results[0].symbol, 'AAPL');
});

test('unknown route -> JSON 404', async () => {
  const { status, body } = await get('/nope');
  assert.equal(status, 404);
  assert.equal(body.error, 'Not found');
});
