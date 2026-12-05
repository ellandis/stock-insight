import { useState, useMemo  } from 'react'
import SearchBox from './components/SearchBox'
import PriceHeader from './components/PriceHeader'
import PriceChart from './components/PriceChart'
import KeyStats from './components/KeyStats'
import NewsList from './components/NewsList'
import StrategyGuide from './components/StrategyGuide'
import InstallButton from './components/InstallButton'
import OfflineBanner from './components/OfflineBanner'

const VIEWS = [
  ['stocks', 'Stocks'],
  ['guide', 'Options guide'],
]

export default function App() {
  const [view, setView] = useState('stocks')
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const guideStock = useMemo(
      () => (data ? { symbol: data.symbol, price: data.quote.price } : null),
      [data],
  )

  async function loadStock(ticker) {
    setLoading(true)
    setError('')
    try {
      const res = await fetch(`/api/stocks/${encodeURIComponent(ticker)}/summary`)
      const body = await res.json()
      if (!res.ok) throw new Error(body.error)
      setData(body)
    } catch (err) {
      setData(null)
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  return (
      <main>
        <div className="topbar">
          <h1>Stock Insight</h1>
          <div className="topbar-right">
          <nav className="tabs">
            {VIEWS.map(([id, label]) => (
                <button
                    key={id}
                    type="button"
                    className={view === id ? 'tab active' : 'tab'}
                    onClick={() => setView(id)}
                >
                  {label}
                </button>
            ))}
          </nav>
            <InstallButton />
          </div>
        </div>
        <OfflineBanner />

        {view === 'stocks' && (
            <>
              <SearchBox onSelect={loadStock} loading={loading} />
              {error && <p style={{ color: 'crimson' }}>{error}</p>}
              {data && (
                  <section className="card">
                    <PriceHeader data={data} />
                    <PriceChart symbol={data.symbol} />
                    {data.warnings?.length > 0 && (
                        <p className="muted">{data.warnings.join(' · ')}</p>
                    )}
                    <KeyStats quote={data.quote} stats={data.stats} currency={data.currency} />
                    <NewsList symbol={data.symbol} />
                  </section>
              )}
            </>
        )}

        {view === 'guide' && (
            <StrategyGuide stock={guideStock} onPickStock={() => setView('stocks')} />
        )}
      </main>
  )
}