import { Router } from 'express';
import { ApiError } from '../lib/errors.js';
import { parseSymbol, parseRange } from '../lib/validate.js';

export function stocksRouter({ finnhub, twelveData }) {
  const r = Router();

  // GET /api/search?q=apple
  r.get('/search', async (req, res) => {
    res.json({ results: await finnhub.search(req.query.q) });
  });

  // GET /api/stocks/AAPL/summary -> price header + key stats in one call
  r.get('/stocks/:symbol/summary', async (req, res) => {
    const symbol = parseSymbol(req.params.symbol);
    const [quote, profile, metrics] = await Promise.allSettled([
      finnhub.quote(symbol),
      finnhub.profile(symbol),
      finnhub.metrics(symbol),
    ]);

    // The quote is required; profile and stats are nice-to-have.
    if (quote.status === 'rejected') throw quote.reason;
    if (!quote.value) throw new ApiError(404, `No data found for ${symbol}`);

    const warnings = [];
    if (profile.status === 'rejected') warnings.push('Company profile unavailable');
    if (metrics.status === 'rejected') warnings.push('Key stats unavailable');

    res.json({
      symbol,
      ...(profile.value ?? {}),
      quote: quote.value,
      stats: metrics.value ?? null,
      warnings,
    });
  });

  // GET /api/stocks/AAPL/history?range=1M
  r.get('/stocks/:symbol/history', async (req, res) => {
    const symbol = parseSymbol(req.params.symbol);
    const range = parseRange(req.query.range);
    const bars = await twelveData.history(symbol, range);
    if (!bars) throw new ApiError(404, `No price history for ${symbol}`);
    res.json({ symbol, range, bars });
  });

  // GET /api/stocks/AAPL/news
  r.get('/stocks/:symbol/news', async (req, res) => {
    const symbol = parseSymbol(req.params.symbol);
    res.json({ symbol, articles: await finnhub.news(symbol) });
  });

  return r;
}
