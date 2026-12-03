// Each strategy builds its legs and its explanation from a context `c`
// (stock, strikes, estimated premiums: see buildContext in optionsMath.js)
// and the analysis `a` (max profit, max loss, breakevens: see payoff.js).
// So every number in the text always matches the chart.

const $ = (n) =>
    `$${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
const usd = (n) => `$${Math.round(n).toLocaleString('en-US')}`

// "You risk $X to make $Y", with a guard for a zero credit.
function riskReward(a) {
    if (a.maxProfit <= 0) {
        return 'At these estimated prices the credit is too small to be worth the risk. On a real chain you would move the strikes or skip the trade.'
    }
    const ratio = Math.max(1, Math.round(-a.maxLoss / a.maxProfit))
    return `You risk ${usd(-a.maxLoss)} to make ${usd(a.maxProfit)}, so one full loss erases about ${ratio} winning ${ratio === 1 ? 'week' : 'weeks'}.`
}

export const STRATEGIES = [
    {
        id: 'covered-call',
        name: 'Covered call',
        outlook: 'Neutral to slightly bullish',
        riskType: 'Same downside as owning the stock, softened by the premium',
        summary:
            'You already own 100 shares. You sell someone the right to buy them from you at a higher price this week, and they pay you a premium for that right.',
        legs: (c) => [
            { type: 'stock', side: 'buy', price: c.spot },
            { type: 'call', side: 'sell', strike: c.callK, premium: c.cShort },
        ],
        setup: (c) => [
            `Own 100 shares of ${c.symbol} (at today’s ${$(c.spot)})`,
            `Sell 1 ${c.symbol} call at the ${$(c.callK)} strike for ${$(c.cShort)} (${usd(c.cShort * 100)} per contract)`,
        ],
        needs: (c) => `100 shares of ${c.symbol} (about ${usd(c.spot * 100)})`,
        howItWins: (c) =>
            `If ${c.symbol} closes at or below ${$(c.callK)} on expiration day, the call expires worthless. You keep the ${usd(c.cShort * 100)} premium and your shares, and can sell another call next week.`,
        howItLoses: (c) =>
            `If the stock falls, you lose on the shares almost as if you had no option; the premium only cushions the first ${$(c.cShort)} per share. If it jumps above ${$(c.callK)}, your shares are sold at that price and you miss every dollar above it.`,
        weekly: () =>
            'Weeklies let you collect premium every week, but each premium is small. One bad earnings gap can wipe out many weeks of income.',
    },
    {
        id: 'cash-secured-put',
        name: 'Cash-secured put',
        outlook: 'Neutral to bullish, happy to buy the stock lower',
        riskType: 'Large: like owning 100 shares bought at the strike',
        summary:
            'You agree to buy 100 shares at a price below today’s, if the stock gets there. You are paid a premium up front for making that promise, and you hold the cash to keep it.',
        legs: (c) => [{ type: 'put', side: 'sell', strike: c.putK, premium: c.pShort }],
        setup: (c) => [
            `Set aside ${usd(c.putK * 100)} in cash`,
            `Sell 1 ${c.symbol} put at the ${$(c.putK)} strike for ${$(c.pShort)} (${usd(c.pShort * 100)} per contract)`,
        ],
        needs: (c) => `${usd(c.putK * 100)} in cash to buy 100 shares of ${c.symbol} at ${$(c.putK)} if assigned`,
        howItWins: (c) =>
            `If ${c.symbol} stays above ${$(c.putK)}, the put expires worthless and you keep the ${usd(c.pShort * 100)}. Your cash is free again for next week.`,
        howItLoses: (c, a) =>
            `If ${c.symbol} drops below ${$(c.putK)}, you are assigned: you must buy 100 shares at ${$(c.putK)} even if they trade far lower. You only start losing money below ${$(a.breakevens[0])}.`,
        weekly: () =>
            'Only sell puts on stocks you would genuinely be fine owning. A week is short, but a sudden drop can still put you in the stock well above its price.',
    },
    {
        id: 'bull-put-spread',
        name: 'Bull put credit spread',
        outlook: 'Neutral to bullish',
        riskType: 'Defined: max loss is known up front',
        summary:
            'A cash-secured put with insurance. You sell a put and buy a cheaper put further below it. The bought put caps how much you can lose.',
        legs: (c) => [
            { type: 'put', side: 'sell', strike: c.putK, premium: c.pShort },
            { type: 'put', side: 'buy', strike: c.wingPutK, premium: c.pLong },
        ],
        setup: (c) => [
            `Sell 1 ${c.symbol} put at the ${$(c.putK)} strike for ${$(c.pShort)}`,
            `Buy 1 ${c.symbol} put at the ${$(c.wingPutK)} strike for ${$(c.pLong)}`,
        ],
        needs: (c, a) => `${usd(-a.maxLoss)} held as collateral (the max loss). No ${c.symbol} shares needed`,
        howItWins: (c, a) =>
            `If ${c.symbol} stays above ${$(c.putK)}, both puts expire worthless and you keep the ${usd(a.maxProfit)} net credit.`,
        howItLoses: (c, a) =>
            `Below ${$(c.putK)} you start losing. At ${$(c.wingPutK)} or lower the loss stops growing, because the put you bought covers you: the most you can lose is the ${$(c.width)} gap between strikes minus the credit, ${usd(-a.maxLoss)}.`,
        weekly: (c, a) => `Popular on weeklies because the risk is capped. ${riskReward(a)}`,
    },
    {
        id: 'bear-call-spread',
        name: 'Bear call credit spread',
        outlook: 'Neutral to bearish',
        riskType: 'Defined: max loss is known up front',
        summary:
            'The mirror image of the bull put spread. You sell a call above the price and buy a cheaper call further above it, betting the stock will not rise past your short strike.',
        legs: (c) => [
            { type: 'call', side: 'sell', strike: c.callK, premium: c.cShort },
            { type: 'call', side: 'buy', strike: c.wingCallK, premium: c.cLong },
        ],
        setup: (c) => [
            `Sell 1 ${c.symbol} call at the ${$(c.callK)} strike for ${$(c.cShort)}`,
            `Buy 1 ${c.symbol} call at the ${$(c.wingCallK)} strike for ${$(c.cLong)}`,
        ],
        needs: (c, a) => `${usd(-a.maxLoss)} held as collateral (the max loss). No ${c.symbol} shares needed`,
        howItWins: (c, a) =>
            `If ${c.symbol} stays below ${$(c.callK)}, both calls expire worthless and you keep the ${usd(a.maxProfit)} credit.`,
        howItLoses: (c, a) =>
            `Above ${$(c.callK)} you start losing; above ${$(c.wingCallK)} the bought call stops the bleeding. Max loss is the ${$(c.width)} strike gap minus the credit, ${usd(-a.maxLoss)}.`,
        weekly: (c, a) =>
            `A sharp rally in a single week is exactly what hurts this trade, so check for news and earnings before expiry. ${riskReward(a)}`,
    },
    {
        id: 'iron-condor',
        name: 'Iron condor',
        outlook: 'Neutral: the stock stays in a range',
        riskType: 'Defined: max loss is known up front',
        summary:
            'A bull put spread and a bear call spread on the same stock at once. You are paid for betting the stock stays between your two short strikes.',
        legs: (c) => [
            { type: 'put', side: 'sell', strike: c.putK, premium: c.pShort },
            { type: 'put', side: 'buy', strike: c.wingPutK, premium: c.pLong },
            { type: 'call', side: 'sell', strike: c.callK, premium: c.cShort },
            { type: 'call', side: 'buy', strike: c.wingCallK, premium: c.cLong },
        ],
        setup: (c) => [
            `Puts: sell 1 ${c.symbol} ${$(c.putK)} put for ${$(c.pShort)}, buy 1 ${$(c.wingPutK)} put for ${$(c.pLong)}`,
            `Calls: sell 1 ${c.symbol} ${$(c.callK)} call for ${$(c.cShort)}, buy 1 ${$(c.wingCallK)} call for ${$(c.cLong)}`,
        ],
        needs: (c, a) => `${usd(-a.maxLoss)} held as collateral (the max loss). No ${c.symbol} shares needed`,
        howItWins: (c, a) =>
            `If ${c.symbol} finishes between ${$(c.putK)} and ${$(c.callK)}, all four options expire worthless and you keep the full ${usd(a.maxProfit)} credit.`,
        howItLoses: (c, a) =>
            `A big move either way hurts. The stock can only finish on one side, so the max loss is one spread’s ${$(c.width)} width minus the total credit, ${usd(-a.maxLoss)}.`,
        weekly: (c, a) =>
            `Works best in calm weeks; avoid weeks with earnings or major economic news. ${riskReward(a)}`,
    },
]

export const GLOSSARY = [
    ['Call', 'The right to buy 100 shares at the strike price until expiration.'],
    ['Put', 'The right to sell 100 shares at the strike price until expiration.'],
    ['Strike', 'The price the option lets you buy or sell at.'],
    ['Premium', 'The price of the option. Quoted per share, so $1.50 means $150 for one contract.'],
    ['Expiration', 'The last day the option exists. Weeklies usually expire on Friday.'],
    ['Assignment', 'When the buyer uses an option you sold, and you must buy or sell the shares.'],
    ['Credit', 'Premium you receive when opening a trade. Your max profit on these strategies.'],
    ['Defined risk', 'The most you can lose is fixed and known before you enter.'],
    ['Breakeven', 'The stock price at expiration where the trade neither makes nor loses money.'],
    ['Volatility', 'How much a stock typically moves, as a yearly percentage. Higher volatility means pricier options.'],
    ['Expected move', 'Roughly how far the stock might move this week (one standard deviation), based on its volatility.'],
]