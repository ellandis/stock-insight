import { useMemo } from 'react'
import { STRATEGIES, GLOSSARY } from '../lib/strategies'
import { analyze } from '../lib/payoff'
import { buildContext, historicalVol } from '../lib/optionsMath'
import useFetch from '../hooks/useFetch'
import PayoffChart from './PayoffChart'

// Used when no stock is chosen. XYZ is a made-up ticker.
const EXAMPLE = { symbol: 'XYZ', spot: 100, sigma: 0.3 }
// Used when a stock is chosen but its volatility can't be calculated.
const ASSUMED_VOL = 0.25

const money = (n) =>
    n === Infinity
        ? 'Unlimited'
        : `${n < 0 ? '−' : ''}$${Math.abs(n).toLocaleString('en-US', { maximumFractionDigits: 2 })}`

function StrategyCard({ s, c, chartRange }) {
    const legs = useMemo(() => s.legs(c), [s, c])
    const a = useMemo(() => analyze(legs, c.spot), [legs, c.spot])

    return (
        <article className="card strategy" id={s.id}>
            <header>
                <h3>{s.name}</h3>
                <p className="muted">
                    {s.outlook} · {s.riskType}
                </p>
            </header>

            <p>{s.summary}</p>

            <div className="strategy-body">
                <div>
                    <h4>Example setup</h4>
                    <ul>
                        {s.setup(c).map((line) => (
                            <li key={line}>{line}</li>
                        ))}
                    </ul>
                    <p className="muted">You need: {s.needs(c, a)}</p>

                    <dl className="facts">
                        <div>
                            <dt>Max profit</dt>
                            <dd className="up">{money(a.maxProfit)}</dd>
                        </div>
                        <div>
                            <dt>Max loss</dt>
                            <dd className="down">{money(a.maxLoss)}</dd>
                        </div>
                        <div>
                            <dt>Breakeven</dt>
                            <dd>{a.breakevens.map((b) => `$${b.toFixed(2)}`).join(' / ') || '—'}</dd>
                        </div>
                    </dl>
                </div>
                <PayoffChart legs={legs} spot={c.spot} range={chartRange} />
            </div>

            <h4>How it makes money</h4>
            <p>{s.howItWins(c, a)}</p>
            <h4>How it loses money</h4>
            <p>{s.howItLoses(c, a)}</p>
            <h4>On weekly options</h4>
            <p>{s.weekly(c, a)}</p>
        </article>
    )
}

// `stock` is { symbol, price } from the Stocks tab, or null if none is chosen.
export default function StrategyGuide({ stock, onPickStock }) {
    const historyUrl = stock
        ? `/api/stocks/${encodeURIComponent(stock.symbol)}/history?range=6M`
        : null
    const { data: history, loading, error } = useFetch(historyUrl)

    // Volatility from about six months of daily closes.
    const sigma = useMemo(
        () => (history?.bars ? historicalVol(history.bars.map((b) => b.close)) : null),
        [history],
    )

    // With a stock chosen, always use its real price. If its volatility
    // isn't available (yet), fall back to a typical 25% and say so.
    const usingStock = Boolean(stock)
    const volAssumed = usingStock && !sigma
    const c = useMemo(
        () =>
            buildContext(
                usingStock
                    ? { symbol: stock.symbol, spot: stock.price, sigma: sigma ?? ASSUMED_VOL }
                    : EXAMPLE,
            ),
        [usingStock, stock, sigma],
    )

    // Show about 3 expected moves either side, between ±6% and ±30%.
    const chartRange = Math.min(0.3, Math.max(0.06, (3 * c.move) / c.spot))

    return (
        <div className="guide">
            <section className="card">
                <h2>
                    Options strategy guide
                    {usingStock && <span className="ticker">{stock.symbol}</span>}
                </h2>

                {usingStock ? (
                    <p>
                        Every example below is built around <strong>{stock.symbol}</strong> at{' '}
                        <strong>${c.spot.toFixed(2)}</strong>, with options expiring in one week.{' '}
                        {volAssumed ? (
                            loading ? (
                                `Loading ${stock.symbol}’s volatility, so a typical ${ASSUMED_VOL * 100}% is assumed for now.`
                            ) : (
                                `Couldn’t load ${stock.symbol}’s price history${error ? ` (${error})` : ''}, so a typical ${ASSUMED_VOL * 100}% volatility is assumed.`
                            )
                        ) : (
                            <>
                                Its volatility over the past six months is{' '}
                                <strong>{(c.sigma * 100).toFixed(1)}%</strong>.
                            </>
                        )}{' '}
                        That makes its expected move this week about <strong>±${c.move.toFixed(2)}</strong>,
                        and the short strikes sit about that far from the price.
                    </p>
                ) : (
                    <p>
                        Every example below uses <strong>XYZ</strong>, a made-up $100 stock, with options
                        expiring in one week.{' '}
                        <button type="button" className="link" onClick={onPickStock}>
                            Pick a stock
                        </button>{' '}
                        to see these strategies with its real price.
                    </p>
                )}

                <p className="notice">
                    Option prices here are <strong>estimates</strong> from the Black-Scholes model, not real
                    quotes. For learning only, not financial advice. Weekly options can lose value fast, and
                    selling options can lose much more than the premium you collect.
                </p>
                <nav className="toc">
                    {STRATEGIES.map((s) => (
                        <a key={s.id} href={`#${s.id}`}>
                            {s.name}
                        </a>
                    ))}
                </nav>
            </section>

            <section className="card">
                <h3>Key terms</h3>
                <dl className="glossary">
                    {GLOSSARY.map(([term, def]) => (
                        <div key={term}>
                            <dt>{term}</dt>
                            <dd>{def}</dd>
                        </div>
                    ))}
                </dl>
            </section>

            {STRATEGIES.map((s) => (
                <StrategyCard key={s.id} s={s} c={c} chartRange={chartRange} />
            ))}
        </div>
    )
}