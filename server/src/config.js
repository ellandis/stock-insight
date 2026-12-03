import 'dotenv/config';

export const config = {
  port: Number(process.env.PORT) || 4000,
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:5173',
  finnhubKey: process.env.FINNHUB_API_KEY || '',
  twelveDataKey: process.env.TWELVEDATA_API_KEY || '',
  mlServiceUrl: process.env.ML_SERVICE_URL || 'http://localhost:8000',
};

export function missingKeys() {
  const missing = [];
  if (!config.finnhubKey) missing.push('FINNHUB_API_KEY');
  if (!config.twelveDataKey) missing.push('TWELVEDATA_API_KEY');
  return missing;
}
