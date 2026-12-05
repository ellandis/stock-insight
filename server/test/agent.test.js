import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { runAgent, MAX_STEPS } from '../src/agent/agent.js';
import { declarations, createHandlers } from '../src/agent/tools.js';
import { parseMessages } from '../src/routes/agent.js';
import { createApp } from '../src/app.js';
import { ApiError } from '../src/lib/errors.js';

// ---- Fakes ----

// ~6 months of daily bars drifting up from 95 to ~105.
const bars = Array.from({ length: 126 }, (_, i) => {
  const close = 95 + i * 0.08 + Math.sin(i) * 1.5;
  return { time: `2026-06-${String((i % 28) + 1).padStart(2, '0')}`, open: close, high: close + 1, low: close - 1, close, volume: 1000 };
});

const finnhub = {
  search: async (q) => [{ symbol: 'NVDA', name: `NVIDIA (${q})`, type: 'Common Stock' }],
  quote: async (s) => (s === 'NOPE' ? null : { price: 100, change: 1, changePercent: 1 }),
  profile: async () => ({ name: 'Test Co', industry: 'Tech' }),
  metrics: async () => ({ peRatio: 30 }),
  news: async () => Array.from({ length: 8 }, (_, i) => ({ headline: `H${i}`, source: 'X', url: `https://x/${i}`, publishedAt: null })),
};
const twelveData = { history: async () => bars };
const handlers = createHandlers({ finnhub, twelveData });

// A scripted model: each generate() call returns the next scripted turn.
function scriptedLlm(script) {
  const seen = [];
  let i = 0;
  return {
    seen,
    toContents: (messages) => messages.map((m) => ({ role: m.role, text: m.content })),
    toolResults: (results) => ({ role: 'tool', results }),
    async generate({ contents }) {
      seen.push(structuredClone(contents));
      const turn = script[Math.min(i++, script.length - 1)];
      return { modelContent: { role: 'model', turn: i }, calls: turn.calls ?? [], text: turn.text ?? '' };
    },
  };
}

// ---- Agent loop ----

test('runs requested tools in parallel, sends results back, returns the final text', async () => {
  const llm = scriptedLlm([
    { calls: [
      { id: '1', name: 'get_stock_summary', args: { symbol: 'aapl' } },
      { id: '2', name: 'get_news', args: { symbol: 'AAPL', limit: 2 } },
    ] },
    { text: '  AAPL is at $100.  ' },
  ]);
  const out = await runAgent({ llm, declarations, handlers, messages: [{ role: 'user', content: 'How is AAPL?' }] });

  assert.equal(out.answer, 'AAPL is at $100.');
  assert.deepEqual(out.steps.map((s) => [s.tool, s.ok]), [['get_stock_summary', true], ['get_news', true]]);

  // Second model call saw: user question, model turn, tool results.
  const second = llm.seen[1];
  assert.equal(second.length, 3);
  const [summary, news] = second[2].results;
  assert.equal(summary.result.symbol, 'AAPL');
  assert.equal(news.result.articles.length, 2);
});

test('a failing tool becomes an error result, not a crash', async () => {
  const llm = scriptedLlm([
    { calls: [{ id: '1', name: 'get_stock_summary', args: { symbol: 'NOPE' } }, { id: '2', name: 'no_such_tool', args: {} }] },
    { text: 'Could not find NOPE.' },
  ]);
  const out = await runAgent({ llm, declarations, handlers, messages: [{ role: 'user', content: 'NOPE?' }] });
  assert.equal(out.answer, 'Could not find NOPE.');
  assert.deepEqual(out.steps.map((s) => s.ok), [false, false]);
  assert.match(llm.seen[1][2].results[0].result.error, /No data found/);
});

test('stops after MAX_STEPS when the model never answers', async () => {
  const llm = scriptedLlm([{ calls: [{ id: '1', name: 'search_ticker', args: { query: 'x' } }] }]);
  const out = await runAgent({ llm, declarations, handlers, messages: [{ role: 'user', content: 'loop' }] });
  assert.match(out.answer, /more lookups/);
  assert.ok(llm.seen.length <= MAX_STEPS);
});

test('empty final answer is an error', async () => {
  const llm = scriptedLlm([{ text: '   ' }]);
  await assert.rejects(
    runAgent({ llm, declarations, handlers, messages: [{ role: 'user', content: 'hi' }] }),
    (e) => e instanceof ApiError && e.status === 502,
  );
});

// ---- Tools ----

test('every declared tool has a handler', () => {
  for (const d of declarations) assert.equal(typeof handlers[d.name], 'function', d.name);
});

test('price history is summarized, not dumped', async () => {
  const h = await handlers.get_price_history({ symbol: 'aapl', range: '6M' });
  assert.equal(h.symbol, 'AAPL');
  assert.ok(h.sampledCloses.length <= 9);
  assert.ok(h.annualizedVolatilityPercent > 0);
  assert.equal(typeof h.changePercent, 'number');
});

test('option strategy: iron condor has defined risk and two breakevens', async () => {
  const r = await handlers.estimate_option_strategy({ symbol: 'XYZ', strategy: 'iron_condor' });
  assert.equal(r.legs.length, 4);
  assert.ok(r.perContract.maxProfit > 0);
  assert.ok(r.perContract.maxLoss < 0);
  assert.equal(r.perContract.breakevens.length, 2);
  assert.equal(r.volatilityIsAssumed, false);
  assert.match(r.note, /estimates/);
});

test('option strategy: unknown strategy and bad symbol are rejected', async () => {
  await assert.rejects(handlers.estimate_option_strategy({ symbol: 'XYZ', strategy: 'yolo' }), /Unknown strategy/);
  await assert.rejects(handlers.get_stock_summary({ symbol: '<script>' }), /Invalid ticker/);
});

// ---- Request validation ----

test('parseMessages validates the chat history', () => {
  assert.throws(() => parseMessages({}), /non-empty array/);
  assert.throws(() => parseMessages({ messages: [{ role: 'system', content: 'x' }] }), /role/);
  assert.throws(() => parseMessages({ messages: [{ role: 'assistant', content: 'x' }] }), /last message/);
  assert.throws(() => parseMessages({ messages: [{ role: 'user', content: 'x'.repeat(2001) }] }), /2000/);
  const long = Array.from({ length: 30 }, (_, i) => ({ role: i % 2 ? 'assistant' : 'user', content: `m${i}` }));
  long.push({ role: 'user', content: 'last' });
  assert.equal(parseMessages({ messages: long }).length, 20);
});

// ---- HTTP route ----

let server, base;
before(async () => {
  const llm = scriptedLlm([{ text: 'Hello from the fake model.' }]);
  server = createApp({ finnhub, twelveData, llm, agentLimit: { max: 1, windowMs: 60_000 }, corsOrigin: '*' }).listen(0);
  await new Promise((r) => server.once('listening', r));
  base = `http://localhost:${server.address().port}/api`;
});
after(() => server.close());

const post = (body) =>
  fetch(`${base}/agent`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body }).then(async (r) => ({ status: r.status, body: await r.json() }));

test('POST /api/agent answers, validates, and rate-limits', async () => {
  const ok = await post(JSON.stringify({ messages: [{ role: 'user', content: 'hi' }] }));
  assert.equal(ok.status, 200);
  assert.equal(ok.body.answer, 'Hello from the fake model.');

  const bad = await post('{not json');
  assert.equal(bad.status, 400);
  assert.equal(bad.body.error, 'Invalid JSON body');

  const limited = await post(JSON.stringify({ messages: [{ role: 'user', content: 'again' }] }));
  assert.equal(limited.status, 429);
});

test('without a model the assistant answers 503', async () => {
  const s = createApp({ finnhub, twelveData, llm: null, corsOrigin: '*' }).listen(0);
  await new Promise((r) => s.once('listening', r));
  const res = await fetch(`http://localhost:${s.address().port}/api/agent`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ messages: [{ role: 'user', content: 'hi' }] }),
  });
  assert.equal(res.status, 503);
  s.close();
});
