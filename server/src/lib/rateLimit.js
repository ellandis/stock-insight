import { ApiError } from './errors.js';

// Fixed-window limiter: at most `max` requests per `windowMs` per client IP.
// In-memory, so it resets on restart; fine for a single server.
export function rateLimit({ max, windowMs, now = () => Date.now() }) {
  const hits = new Map(); // ip -> { count, resetAt }

  return (req, _res, next) => {
    const key = req.ip ?? 'unknown';
    const t = now();
    let entry = hits.get(key);
    if (!entry || entry.resetAt <= t) {
      entry = { count: 0, resetAt: t + windowMs };
      hits.set(key, entry);
    }
    entry.count++;
    if (entry.count > max) {
      const secs = Math.ceil((entry.resetAt - t) / 1000);
      return next(new ApiError(429, `Too many questions. Try again in ${secs}s`));
    }
    next();
  };
}
