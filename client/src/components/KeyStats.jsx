import { fmtPrice, fmtCompact, fmtNumber } from '../lib/format'

export default function KeyStats({ quote, stats, currency }) {
    const s = stats ?? {}
    const range = (lo, hi) =>
        `${fmtPrice(lo, currency)} – ${fmtPrice(hi, currency)}`

    const items = [
        { label: 'Open', value: fmtPrice(quote.open, currency) },
        { label: 'Previous close', value: fmtPrice(quote.prevClose, currency) },
        { label: 'Day range', value: range(quote.low, quote.high) },
        { label: '52-week range', value: range(s.week52Low, s.week52High) },
        { label: 'Market cap', value: fmtCompact(s.marketCap, '$') },
        { label: 'P/E (TTM)', value: fmtNumber(s.peRatio) },
        { label: 'EPS (TTM)', value: fmtNumber(s.eps) },
        { label: 'Dividend yield', value: s.dividendYield != null ? `${fmtNumber(s.dividendYield)}%` : '—' },
        { label: 'Beta', value: fmtNumber(s.beta) },
        { label: 'Avg volume (10d)', value: fmtCompact(s.avgVolume10d) },
    ]

    return (
        <dl className="stats">
            {items.map((item) => (
                <div className="stat" key={item.label}>
                    <dt>{item.label}</dt>
                    <dd>{item.value}</dd>
                </div>
            ))}
        </dl>
    )
}