import { existsSync } from 'node:fs';
import { config, missingKeys } from './config.js';
import { createApp } from './app.js';
import { TtlCache } from './lib/cache.js';
import { createFinnhub } from './providers/finnhub.js';
import { createTwelveData } from './providers/twelvedata.js';
import { createGeminiLlm } from './agent/gemini.js';

const cache = new TtlCache();
const app = createApp({
  finnhub: createFinnhub({ apiKey: config.finnhubKey, cache }),
  twelveData: createTwelveData({ apiKey: config.twelveDataKey, cache }),
  llm: config.geminiKey ? createGeminiLlm({ apiKey: config.geminiKey, model: config.geminiModel }) : null,
  corsOrigin: config.corsOrigin,
  missingKeys: missingKeys(),
  staticDir: config.clientDist,
});

const server = app.listen(config.port, () => {
  console.log(`[${new Date().toISOString()}] Stock Insight on http://localhost:${config.port}`);
  if (existsSync(config.clientDist)) console.log(`Serving the app from ${config.clientDist}`);
  else console.log('No built app found: API only. Run "npm run build" in client to serve the app here.');
  if (config.geminiKey) console.log(`Assistant using ${config.geminiModel}`);
  const missing = missingKeys();
  if (missing.length) console.warn(`Missing env vars: ${missing.join(', ')} (see .env.example)`);
});

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`Port ${config.port} is already in use. Is the background server already running?`);
    process.exit(1);
  }
  throw err;
});
