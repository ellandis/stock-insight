import express from 'express';
import cors from 'cors';
import { stocksRouter } from './routes/stocks.js';
import { ApiError } from './lib/errors.js';

// Build the app from injected providers so tests can pass in fakes.
export function createApp({ finnhub, twelveData, corsOrigin, missingKeys = [] }) {
  const app = express();
  app.disable('x-powered-by');
  app.use(cors({ origin: corsOrigin }));
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ ok: missingKeys.length === 0, missingKeys });
  });

  app.use('/api', stocksRouter({ finnhub, twelveData }));

  app.use('/api', (_req, _res, next) => next(new ApiError(404, 'Not found')));

  // Express 5 forwards rejected promises from async handlers here.
  app.use((err, _req, res, _next) => {
    const status = err instanceof ApiError ? err.status : 500;
    if (status >= 500) console.error(err);
    res.status(status).json({ error: status === 500 ? 'Internal server error' : err.message });
  });

  return app;
}
