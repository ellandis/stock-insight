import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TtlCache } from '../src/lib/cache.js';

test('cache returns value until it expires', () => {
  let t = 0;
  const c = new TtlCache({ now: () => t });
  c.set('k', 42, 1000);
  assert.equal(c.get('k'), 42);
  t = 1000;
  assert.equal(c.get('k'), undefined);
});

test('wrap shares one in-flight load between concurrent callers', async () => {
  const c = new TtlCache();
  let calls = 0;
  const loader = async () => {
    calls++;
    await new Promise((r) => setTimeout(r, 10));
    return 'v';
  };
  const [a, b] = await Promise.all([c.wrap('k', 1000, loader), c.wrap('k', 1000, loader)]);
  assert.deepEqual([a, b, calls], ['v', 'v', 1]);
});

test('wrap does not cache failures', async () => {
  const c = new TtlCache();
  await assert.rejects(c.wrap('k', 1000, async () => { throw new Error('boom'); }));
  assert.equal(await c.wrap('k', 1000, async () => 'ok'), 'ok');
});

test('evicts the oldest entry when full', () => {
  const c = new TtlCache({ maxEntries: 2 });
  c.set('a', 1, 1000);
  c.set('b', 2, 1000);
  c.set('c', 3, 1000);
  assert.equal(c.get('a'), undefined);
  assert.equal(c.get('c'), 3);
});
