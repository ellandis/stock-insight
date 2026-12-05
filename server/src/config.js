import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

// Load server/.env by its own location, so the keys are found no matter
// which folder the server is started from (Task Scheduler starts elsewhere).
dotenv.config({ path: fileURLToPath(new URL('../.env', import.meta.url)), quiet: true });

export const config = {
  port: Number(process.env.PORT) || 4000,
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:5173',
  finnhubKey: process.env.FINNHUB_API_KEY || '',
  twelveDataKey: process.env.TWELVEDATA_API_KEY || '',
  geminiKey: process.env.GEMINI_API_KEY || '',
  geminiModel: process.env.GEMINI_MODEL || 'gemini-flash-latest',
  mlServiceUrl: process.env.ML_SERVICE_URL || 'http://localhost:8000',
  // The built React app (client/dist), served by Express at the same address as the API.
  clientDist: process.env.CLIENT_DIST || fileURLToPath(new URL('../../client/dist', import.meta.url)),
};

export function missingKeys() {
  const missing = [];
  if (!config.finnhubKey) missing.push('FINNHUB_API_KEY');
  if (!config.twelveDataKey) missing.push('TWELVEDATA_API_KEY');
  if (!config.geminiKey) missing.push('GEMINI_API_KEY');
  return missing;
}
