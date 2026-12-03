# Stock Insight

A stock app that shows the key details for a ticker (price, daily change, key stats, chart, news) along with a short-term ML price forecast that is backtested against a naive baseline.

> For education only. Forecasts are not financial advice.

## Architecture

```
React (Vite)  ──►  Express API (server/)  ──►  Finnhub      quotes, stats, news, search
                         │                 ──►  Twelve Data  price history
                         └──────────────►  ML service (ml/, Python + LightGBM)   [step 4]
```

The Express API is the only component that holds the API keys. It caches every provider call, so the free tiers go further.

## Status

- [x] **Step 1: Express API + data endpoints**
- [ ] Step 2: React stock page
- [ ] Step 3: Price chart
- [ ] Step 4: ML forecasting service
- [ ] Step 5: Prediction card
- [ ] Step 6: Docker Compose

## Run the API

```bash
cd server
cp .env.example .env      # add your free Finnhub + Twelve Data keys
npm install
npm run dev               # http://localhost:4000
npm test
```

## Endpoints

| Method | Path | Returns |
|---|---|---|
| GET | `/api/health` | `{ ok, missingKeys }` |
| GET | `/api/search?q=apple` | matching US tickers |
| GET | `/api/stocks/:symbol/summary` | company profile, quote, key stats |
| GET | `/api/stocks/:symbol/history?range=1D\|1W\|1M\|6M\|1Y\|5Y` | OHLCV bars, oldest first |
| GET | `/api/stocks/:symbol/news` | up to 8 recent headlines |

Errors always come back as `{ "error": "message" }` with a 400, 404, 429 or 502 status.
