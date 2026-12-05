import { existsSync } from 'node:fs';
import { join } from 'node:path';
import express from 'express';
import cors from 'cors';
import { stocksRouter } from './routes/stocks.js';
import { agentRouter } from './routes/agent.js';
import { declarations, createHandlers } from './agent/tools.js';
import { ApiError } from './lib/errors.js';

// Build the app from injected providers so tests can pass in fakes.
// `llm` is the model adapter for the assistant (null if not configured).
// `staticDir` is the built React app to serve (optional).
export function createApp({ finnhub, twelveData, llm = null, agentLimit, corsOrigin, missingKeys = [], staticDir = null }) {
  const app = express();
  app.disable('x-powered-by');
  app.use(cors({ origin: corsOrigin }));
  app.use(express.json({ limit: '50kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: missingKeys.length === 0, missingKeys, assistant: Boolean(llm) });
  });

  app.use('/api', stocksRouter({ finnhub, twelveData }));
  app.use(
    '/api',
    agentRouter({ llm, declarations, handlers: createHandlers({ finnhub, twelveData }), limit: agentLimit }),
  );

  app.use('/api', (_req, _res, next) => next(new ApiError(404, 'Not found')));

  // Serve the built React app, if there is one. Any other page address
  // gets index.html, so React decides what to show.
  if (staticDir && existsSync(join(staticDir, 'index.html'))) {
    app.use(express.static(staticDir, { index: 'index.html' }));
    app.use((req, res, next) => {
      if (req.method !== 'GET' || !req.accepts('html')) return next();
      res.sendFile(join(staticDir, 'index.html'));
    });
  }

  // Express 5 forwards rejected promises from async handlers here.
  app.use((err, _req, res, _next) => {
    if (err instanceof ApiError) {
      if (err.status >= 500 && err.status !== 503) console.error(err);
      return res.status(err.status).json({ error: err.message });
    }
    // Errors from express.json(): malformed or oversized request bodies.
    if (err.status === 400) return res.status(400).json({ error: 'Invalid JSON body' });
    if (err.status === 413) return res.status(413).json({ error: 'Request too large' });

    console.error(err);
    res.status(500).json({ error: 'Internal server error' });
  });

  return app;
}
