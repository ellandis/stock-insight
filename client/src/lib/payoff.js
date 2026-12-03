// Profit or loss per share for one leg, if held to expiration
// and the stock finishes at price S.
export function legPayoff(leg, S) {
    const sign = leg.side === 'buy' ? 1 : -1
    if (leg.type === 'stock') return sign * (S - leg.price)
    const intrinsic =
        leg.type === 'call' ? Math.max(S - leg.strike, 0) : Math.max(leg.strike - S, 0)
    return sign * (intrinsic - leg.premium)
}

// A strategy's payoff is just the sum of its legs.
export function strategyPayoff(legs, S) {
    return legs.reduce((total, leg) => total + legPayoff(leg, S), 0)
}

// Scan prices from $0 to 3x spot to find max profit, max loss and breakevens.
// Results are per contract (100 shares).
export function analyze(legs, spot) {
    const steps = 3000
    const hi = spot * 3
    let maxProfit = -Infinity
    let maxLoss = Infinity
    const breakevens = []
    let prevS = 0
    let prevP = strategyPayoff(legs, 0)

    for (let i = 0; i <= steps; i++) {
        const S = (hi * i) / steps
        const p = strategyPayoff(legs, S)
        maxProfit = Math.max(maxProfit, p)
        maxLoss = Math.min(maxLoss, p)
        if (i > 0 && Math.sign(p) !== Math.sign(prevP) && p !== 0) {
            // Linear interpolation between the two grid points around zero.
            breakevens.push(prevS + ((0 - prevP) * (S - prevS)) / (p - prevP))
        }
        prevS = S
        prevP = p
    }

    // Still climbing at the top of the scan means profit has no ceiling.
    const unlimitedProfit = strategyPayoff(legs, hi) > strategyPayoff(legs, hi * 0.99) + 1e-9

    const netPremium = legs
        .filter((l) => l.type !== 'stock')
        .reduce((sum, l) => sum + (l.side === 'sell' ? l.premium : -l.premium), 0)

    const cents = (x) => Math.round(x * 100) / 100
    return {
        maxProfit: unlimitedProfit ? Infinity : cents(maxProfit * 100),
        maxLoss: cents(maxLoss * 100),
        breakevens: breakevens.map(cents),
        netPremium: cents(netPremium * 100),
    }
}