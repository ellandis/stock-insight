import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createApp } from '../src/app.js';

const finnhub = { quote: async () => ({ price: 1 }), profile: async () => ({}), metrics: async () => ({}) };
const twelveData = {};

let dir, server, base;
before(async () => {
  dir = mkdtempSync(join(tmpdir(), 'dist-'));
  writeFileSync(join(dir, 'index.html'), '<!doctype html><title>Stock Insight</title>');
  writeFileSync(join(dir, 'sw.js'), '// service worker');
  server = createApp({ finnhub, twelveData, corsOrigin: '*', staticDir: dir }).listen(0);
  await new Promise((r) => server.once('listening', r));
  base = `http://localhost:${server.address().port}`;
});
after(() => {
  server.close();
  rmSync(dir, { recursive: true, force: true });
});

test('serves the built app and its files', async () => {
  const home = await fetch(`${base}/`);
  assert.equal(home.status, 200);
  assert.match(await home.text(), /Stock Insight/);
  assert.equal(await (await fetch(`${base}/sw.js`)).text(), '// service worker');
});

test('other page addresses fall back to index.html', async () => {
  const res = await fetch(`${base}/guide`, { headers: { Accept: 'text/html' } });
  assert.equal(res.status, 200);
  assert.match(await res.text(), /Stock Insight/);
});

test('API routes still work and unknown ones stay JSON 404s', async () => {
  assert.equal((await fetch(`${base}/api/health`)).status, 200);
  const res = await fetch(`${base}/api/nope`, { headers: { Accept: 'text/html' } });
  assert.equal(res.status, 404);
  assert.deepEqual(await res.json(), { error: 'Not found' });
});

test('without a built app, only the API is served', async () => {
  const s = createApp({ finnhub, twelveData, corsOrigin: '*', staticDir: join(dir, 'missing') }).listen(0);
  await new Promise((r) => s.once('listening', r));
  const res = await fetch(`http://localhost:${s.address().port}/`);
  assert.equal(res.status, 404);
  s.close();
});
