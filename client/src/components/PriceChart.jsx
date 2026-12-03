import { useEffect, useRef, useState } from 'react'
import { createChart, AreaSeries, ColorType } from 'lightweight-charts'
import { fmtPercent } from '../lib/format'

const RANGES = ['1D', '1W', '1M', '6M', '1Y', '5Y']
const GREEN = '#0a8f4e'
const RED = '#d6293e'

// Daily bars come as '2026-12-01'; the chart accepts that as-is.
// Intraday bars come as '2026-12-01 15:55:00' in New York time. We treat that
// clock time as UTC so the axis shows market hours (9:30–4:00) wherever you are.
function toChartTime(datetime) {
    if (datetime.length === 10) return datetime
    const [date, time] = datetime.split(' ')
    const [y, m, d] = date.split('-').map(Number)
    const [h, min] = time.split(':').map(Number)
    return Date.UTC(y, m - 1, d, h, min) / 1000
}

export default function PriceChart({ symbol }) {
    const containerRef = useRef(null) // the <div> the chart draws into
    const chartRef = useRef(null)     // the chart object
    const seriesRef = useRef(null)    // the price line inside the chart

    const [range, setRange] = useState('1M')
    const [bars, setBars] = useState([])
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState('')

    // Effect 1: create the chart once, destroy it when the component goes away.
    useEffect(() => {
        const chart = createChart(containerRef.current, {
            autoSize: true,
            layout: {
                background: { type: ColorType.Solid, color: 'transparent' },
                textColor: '#6b7480',
                fontFamily: 'Inter, system-ui, sans-serif',
            },
            grid: { vertLines: { visible: false }, horzLines: { color: '#eef1f4' } },
            rightPriceScale: { borderVisible: false },
            timeScale: { borderVisible: false },
        })
        chartRef.current = chart
        seriesRef.current = chart.addSeries(AreaSeries, { lineWidth: 2, priceLineVisible: false })

        return () => {
            chart.remove()
            chartRef.current = null
            seriesRef.current = null
        }
    }, [])

    // Effect 2: fetch price history whenever the symbol or range changes.
    useEffect(() => {
        const controller = new AbortController()
        setLoading(true)
        setError('')

        fetch(`/api/stocks/${encodeURIComponent(symbol)}/history?range=${range}`, {
            signal: controller.signal,
        })
            .then(async (res) => {
                const body = await res.json()
                if (!res.ok) throw new Error(body.error)
                return body.bars
            })
            .then((b) => {
                setBars(b)
                setLoading(false)
            })
            .catch((err) => {
                if (err.name === 'AbortError') return
                setBars([])
                setError(err.message)
                setLoading(false)
            })

        return () => controller.abort()
    }, [symbol, range])

    // Effect 3: push new data into the chart and color it green or red.
    useEffect(() => {
        const chart = chartRef.current
        const series = seriesRef.current
        if (!chart || !series) return

        const up = bars.length < 2 || bars.at(-1).close >= bars[0].close
        const color = up ? GREEN : RED
        series.applyOptions({ lineColor: color, topColor: color + '40', bottomColor: color + '00' })
        series.setData(bars.map((b) => ({ time: toChartTime(b.time), value: b.close })))

        chart.timeScale().applyOptions({ timeVisible: range === '1D' || range === '1W' })
        chart.timeScale().fitContent()
    }, [bars, range])

    const change =
        bars.length > 1 ? ((bars.at(-1).close - bars[0].close) / bars[0].close) * 100 : null

    return (
        <div className="chart-card">
            <div className="chart-top">
                <div className="ranges">
                    {RANGES.map((r) => (
                        <button
                            key={r}
                            type="button"
                            className={r === range ? 'range active' : 'range'}
                            onClick={() => setRange(r)}
                        >
                            {r}
                        </button>
                    ))}
                </div>
                {change !== null && (
                    <span className={change >= 0 ? 'up' : 'down'}>
            {fmtPercent(change)} over {range}
          </span>
                )}
            </div>

            <div className="chart-wrap">
                <div ref={containerRef} className="chart" />
                {loading && <div className="chart-overlay">Loading…</div>}
                {error && <div className="chart-overlay error">{error}</div>}
            </div>
        </div>
    )
}