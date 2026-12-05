import { parseSymbol, parseRange, RANGES } from '../lib/validate.js';
import { ApiError } from '../lib/errors.js';
import { analyze } from '../options/payoff.js';
import { buildContext, historicalVol } from '../options/optionsMath.js';

const round = (n, d = 2) => (typeof n === 'number' && Number.isFinite(n) ? Math.round(n * 10 ** d) / 10 ** d : null);

const STRATEGIES = {
  covered_call: (c) => [
    { type: 'stock', side: 'buy', price: c.spot },
    { type: 'call', side: 'sell', strike: c.callK, premium: c.cShort },
  ],
  cash_secured_put: (c) => [{ type: 'put', side: 'sell', strike: c.putK, premium: c.pShort }],
  bull_put_spread: (c) => [
    { type: 'put', side: 'sell', strike: c.putK, premium: c.pShort },
    { type: 'put', side: 'buy', strike: c.wingPutK, premium: c.pLong },
  ],
  bear_call_spread: (c) => [
    { type: 'call', side: 'sell', strike: c.callK, premium: c.cShort },
    { type: 'call', side: 'buy', strike: c.wingCallK, premium: c.cLong },
  ],
  iron_condor: (c) => [
    ...STRATEGIES.bull_put_spread(c),
    ...STRATEGIES.bear_call_spread(c),
  ],
};

// Tool schemas the model sees. Descriptions matter: they are how the model
// decides which tool to call and with what arguments.
export const declarations = [
  {
    name: 'search_ticker',
    description: 'Find US stock or ETF ticker symbols by company name. Use when the user names a company but not its ticker.',
    parametersJsonSchema: {
      type: 'object',
      properties: { query: { type: 'string', description: 'Company name or partial ticker, e.g. "nvidia"' } },
      required: ['query'],
    },
  },
  {
    name: 'get_stock_summary',
    description: 'Current price, daily change, company profile and key stats (market cap, P/E, EPS, 52-week range, dividend yield, beta) for one ticker.',
    parametersJsonSchema: {
      type: 'object',
      properties: { symbol: { type: 'string', description: 'Ticker symbol, e.g. AAPL' } },
      required: ['symbol'],
    },
  },
  {
    name: 'get_price_history',
    description: 'Price performance over a period: start and end price, percent change, high and low, annualized volatility, and a few sampled closing prices.',
    parametersJsonSchema: {
      type: 'object',
      properties: {
        symbol: { type: 'string' },
        range: { type: 'string', enum: RANGES, description: 'Time period. Default 1M.' },
      },
      required: ['symbol'],
    },
  },
  {
    name: 'get_news',
    description: 'Recent news headlines (past 7 days) for one ticker, newest first.',
    parametersJsonSchema: {
      type: 'object',
      properties: {
        symbol: { type: 'string' },
        limit: { type: 'integer', minimum: 1, maximum: 5, description: 'How many headlines. Default 5.' },
      },
      required: ['symbol'],
    },
  },
  {
    name: 'estimate_option_strategy',
    description:
      'Build an example one-week options strategy for a ticker and calculate its max profit, max loss and breakevens. ' +
      'Strikes are placed about one expected weekly move from the price. Premiums are ESTIMATES from Black-Scholes using ' +
      'six-month historical volatility, not real market quotes.',
    parametersJsonSchema: {
      type: 'object',
      properties: {
        symbol: { type: 'string' },
        strategy: { type: 'string', enum: Object.keys(STRATEGIES) },
      },
      required: ['symbol', 'strategy'],
    },
  },
];

// The functions that actually run when the model calls a tool.
export function createHandlers({ finnhub, twelveData }) {
  return {
    async search_ticker({ query }) {
      return { results: (await finnhub.search(query)).slice(0, 5) };
    },

    async get_stock_summary({ symbol }) {
      const s = parseSymbol(symbol);
      const [quote, profile, stats] = await Promise.all([
        finnhub.quote(s),
        finnhub.profile(s).catch(() => null),
        finnhub.metrics(s).catch(() => null),
      ]);
      if (!quote) throw new ApiError(404, `No data found for ${s}`);
      return { symbol: s, name: profile?.name ?? null, industry: profile?.industry ?? null, quote, stats };
    },

    async get_price_history({ symbol, range = '1M' }) {
      const s = parseSymbol(symbol);
      const r = parseRange(range);
      const bars = await twelveData.history(s, r);
      if (!bars?.length) throw new ApiError(404, `No price history for ${s}`);
      const closes = bars.map((b) => b.close);
      const first = bars[0];
      const last = bars.at(-1);
      const every = Math.max(1, Math.floor(bars.length / 8));
      const daily = ['1M', '6M', '1Y'].includes(r);
      return {
        symbol: s,
        range: r,
        from: first.time,
        to: last.time,
        startPrice: round(first.close),
        endPrice: round(last.close),
        changePercent: round(((last.close - first.close) / first.close) * 100),
        high: round(Math.max(...bars.map((b) => b.high))),
        low: round(Math.min(...bars.map((b) => b.low))),
        annualizedVolatilityPercent: daily ? round((historicalVol(closes) ?? NaN) * 100, 1) : null,
        sampledCloses: bars.filter((_, i) => i % every === 0).map((b) => [b.time, round(b.close)]),
      };
    },

    async get_news({ symbol, limit = 5 }) {
      const s = parseSymbol(symbol);
      const n = Math.min(5, Math.max(1, Number(limit) || 5));
      const articles = (await finnhub.news(s)).slice(0, n);
      return {
        symbol: s,
        articles: articles.map((a) => ({ headline: a.headline, source: a.source, publishedAt: a.publishedAt, url: a.url })),
      };
    },

    async estimate_option_strategy({ symbol, strategy }) {
      const s = parseSymbol(symbol);
      const build = STRATEGIES[strategy];
      if (!build) throw new ApiError(400, `Unknown strategy "${strategy}"`);

      const quote = await finnhub.quote(s);
      if (!quote?.price) throw new ApiError(404, `No price for ${s}`);
      const bars = await twelveData.history(s, '6M').catch(() => null);
      const vol = bars ? historicalVol(bars.map((b) => b.close)) : null;

      const c = buildContext({ symbol: s, spot: quote.price, sigma: vol ?? 0.25 });
      const legs = build(c);
      const a = analyze(legs, c.spot);
      return {
        symbol: s,
        strategy,
        stockPrice: round(c.spot),
        daysToExpiration: c.days,
        volatilityPercent: round(c.sigma * 100, 1),
        volatilityIsAssumed: vol == null,
        expectedWeeklyMove: round(c.move),
        legs: legs.map((l) =>
          l.type === 'stock'
            ? { action: 'own', what: '100 shares', price: round(l.price) }
            : { action: l.side, what: l.type, strike: l.strike, estimatedPremium: l.premium },
        ),
        perContract: {
          maxProfit: a.maxProfit === Infinity ? 'unlimited' : a.maxProfit,
          maxLoss: a.maxLoss,
          breakevens: a.breakevens,
          netCredit: a.netPremium,
        },
        note: 'Premiums are Black-Scholes estimates, not market quotes. Real prices differ (implied volatility, bid/ask spread).',
      };
    },
  };
}
