// Small in-memory TTL cache. Free API tiers are tight, so every provider
// call goes through here. Concurrent requests for the same key share one
// in-flight promise instead of each hitting the provider.
export class TtlCache {
  constructor({ now = () => Date.now(), maxEntries = 1000 } = {}) {
    this.now = now;
    this.maxEntries = maxEntries;
    this.store = new Map(); // key -> { value, expires }
    this.inflight = new Map(); // key -> Promise
  }

  get(key) {
    const hit = this.store.get(key);
    if (!hit) return undefined;
    if (hit.expires <= this.now()) {
      this.store.delete(key);
      return undefined;
    }
    return hit.value;
  }

  set(key, value, ttlMs) {
    if (this.store.size >= this.maxEntries) {
      // Map keeps insertion order, so the first key is the oldest.
      this.store.delete(this.store.keys().next().value);
    }
    this.store.set(key, { value, expires: this.now() + ttlMs });
  }

  async wrap(key, ttlMs, loader) {
    const cached = this.get(key);
    if (cached !== undefined) return cached;
    if (this.inflight.has(key)) return this.inflight.get(key);

    const p = (async () => {
      try {
        const value = await loader();
        this.set(key, value, ttlMs);
        return value;
      } finally {
        this.inflight.delete(key);
      }
    })();
    this.inflight.set(key, p);
    return p;
  }
}

export const SECOND = 1000;
export const MINUTE = 60 * SECOND;
export const HOUR = 60 * MINUTE;
