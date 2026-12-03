// Standard normal cumulative distribution, N(x).
// Uses the Abramowitz & Stegun approximation of erf (error < 1.5e-7).
export function normCdf(x) {
    const z = Math.abs(x) / Math.SQRT2
    const t = 1 / (1 + 0.3275911 * z)
    const poly = ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t
    const erf = 1 - poly * Math.exp(-z * z)
    return 0.5 * (1 + Math.sign(x) * erf)
}

// Black-Scholes price of a European option.
// S = stock price, K = strike, T = years to expiration,
// sigma = annual volatility (0.25 = 25%), r = risk-free rate.
export function bsPrice(type, S, K, T, sigma, r = 0.04) {
    const sqrtT = Math.sqrt(T)
    const d1 = (Math.log(S / K) + (r + (sigma * sigma) / 2) * T) / (sigma * sqrtT)
    const d2 = d1 - sigma * sqrtT
    if (type === 'call') return S * normCdf(d1) - K * Math.exp(-r * T) * normCdf(d2)
    return K * Math.exp(-r * T) * normCdf(-d2) - S * normCdf(-d1)
}

// Annualized volatility from daily closing prices:
// the standard deviation of daily log returns, scaled by sqrt(252 trading days).
export function historicalVol(closes) {
    if (closes.length < 21) return null
    const rets = []
    for (let i = 1; i < closes.length; i++) rets.push(Math.log(closes[i] / closes[i - 1]))
    const mean = rets.reduce((a, b) => a + b, 0) / rets.length
    const variance = rets.reduce((a, r) => a + (r - mean) ** 2, 0) / (rets.length - 1)
    return Math.sqrt(variance) * Math.sqrt(252)
}

// Typical strike spacing for weekly options at a given stock price.
export function strikeStep(spot) {
    if (spot < 25) return 0.5
    if (spot < 200) return 1
    if (spot < 500) return 2.5
    return 5
}

const roundTo = (x, step) => Math.round(x / step) * step
const fix = (x) => Math.round(x * 100) / 100

// Picks example strikes and estimated premiums for a one-week trade.
// Short strikes sit about one "expected weekly move" away from the price.
export function buildContext({ symbol, spot, sigma, days = 7 }) {
    const T = days / 365
    const step = strikeStep(spot)
    const move = spot * sigma * Math.sqrt(T) // one standard deviation for the week
    const width = Math.max(step, roundTo(spot * 0.025, step))

    const callK = fix(Math.max(Math.ceil((spot + move) / step) * step, Math.ceil(spot / step + 1) * step))
    const putK = fix(Math.min(Math.floor((spot - move) / step) * step, Math.floor(spot / step - 1) * step))
    const wingCallK = fix(callK + width)
    const wingPutK = fix(putK - width)

    // Options under $3 trade in pennies; above that, in nickels.
    const prem = (type, K) => {
        const p = bsPrice(type, spot, K, T, sigma)
        return fix(Math.max(0.01, roundTo(p, p < 3 ? 0.01 : 0.05)))
    }

    return {
        symbol,
        spot,
        sigma,
        days,
        move,
        width,
        callK,
        putK,
        wingCallK,
        wingPutK,
        cShort: prem('call', callK),
        cLong: prem('call', wingCallK),
        pShort: prem('put', putK),
        pLong: prem('put', wingPutK),
    }
}