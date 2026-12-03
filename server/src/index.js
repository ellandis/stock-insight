import { config, missingKeys } from './config.js';
import { createApp } from './app.js';
import { TtlCache } from './lib/cache.js';
import { createFinnhub } from './providers/finnhub.js';
import { createTwelveData } from './providers/twelvedata.js';

const cache = new TtlCache();
const app = createApp({
  finnhub: createFinnhub({ apiKey: config.finnhubKey, cache }),
  twelveData: createTwelveData({ apiKey: config.twelveDataKey, cache }),
  corsOrigin: config.corsOrigin,
  missingKeys: missingKeys(),
});

app.listen(config.port, () => {
  console.log(`Stock Insight API on http://localhost:${config.port}`);
  const missing = missingKeys();
  if (missing.length) console.warn(`Missing env vars: ${missing.join(', ')} (see .env.example)`);
});
