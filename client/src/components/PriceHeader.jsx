import { fmtPrice, fmtChange, fmtPercent } from '../lib/format'

export default function PriceHeader({ data }) {
    const { name, symbol, exchange, logo, currency, quote } = data
    const up = (quote.change ?? 0) >= 0

    return (
        <header className="price-header">
            {logo && <img className="logo" src={logo} alt="" />}
            <div>
                <h2>
                    {name ?? symbol}
                    <span className="ticker">
            {symbol}
                        {exchange && ` · ${exchange}`}
          </span>
                </h2>

                <div className="price-row">
                    <span className="price">{fmtPrice(quote.price, currency)}</span>
                    <span className={`change ${up ? 'up' : 'down'}`}>
            {up ? '▲' : '▼'} {fmtChange(quote.change)} ({fmtPercent(quote.changePercent)})
          </span>
                </div>

                {quote.asOf && (
                    <p className="muted">As of {new Date(quote.asOf).toLocaleString()}</p>
                )}
            </div>
        </header>
    )
}