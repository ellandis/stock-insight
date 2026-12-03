import { ApiError } from './errors.js';

// Tickers like AAPL, BRK.B, RDS-A. Kept strict so user input never
// reaches a provider URL unescaped.
const SYMBOL_RE = /^[A-Z][A-Z0-9.\-]{0,9}$/;

export function parseSymbol(raw) {
  const symbol = String(raw ?? '').trim().toUpperCase();
  if (!SYMBOL_RE.test(symbol)) throw new ApiError(400, `Invalid ticker symbol: "${String(raw).slice(0, 20)}"`);
  return symbol;
}

export const RANGES = ['1D', '1W', '1M', '6M', '1Y', '5Y'];

export function parseRange(raw) {
  const range = String(raw ?? '1M').toUpperCase();
  if (!RANGES.includes(range)) throw new ApiError(400, `Invalid range. Use one of: ${RANGES.join(', ')}`);
  return range;
}
