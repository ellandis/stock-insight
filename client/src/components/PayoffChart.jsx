import { useId, useMemo } from 'react'
import { strategyPayoff } from '../lib/payoff'

const W = 320
const H = 150
const PAD = 8

// Draws profit/loss at expiration for stock prices within ±range of spot
// (range 0.2 = 20% either side).
export default function PayoffChart({ legs, spot, range = 0.2 }) {
    const id = useId().replace(/[^a-zA-Z0-9_-]/g, '')

    const { line, area, zeroY, spotX, lo, hi } = useMemo(() => {
        const lo = spot * (1 - range)
        const hi = spot * (1 + range)
        const n = 120
        const pts = Array.from({ length: n + 1 }, (_, i) => {
            const S = lo + ((hi - lo) * i) / n
            return [S, strategyPayoff(legs, S)]
        })
        const ys = pts.map((p) => p[1])
        const maxY = Math.max(...ys, 0)
        const minY = Math.min(...ys, 0)
        const span = maxY - minY || 1

        const x = (S) => PAD + ((S - lo) / (hi - lo)) * (W - 2 * PAD)
        const y = (v) => PAD + ((maxY - v) / span) * (H - 2 * PAD)

        const line = pts.map(([S, v]) => `${x(S).toFixed(1)},${y(v).toFixed(1)}`).join(' ')
        const zeroY = y(0)
        const area = `${x(lo)},${zeroY} ${line} ${x(hi)},${zeroY}`
        return { line, area, zeroY, spotX: x(spot), lo, hi }
    }, [legs, spot, range])

    return (
        <figure className="payoff">
            <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Profit and loss at expiration">
                <defs>
                    <clipPath id={`${id}-above`}>
                        <rect x="0" y="0" width={W} height={zeroY} />
                    </clipPath>
                    <clipPath id={`${id}-below`}>
                        <rect x="0" y={zeroY} width={W} height={H - zeroY} />
                    </clipPath>
                </defs>

                <polygon points={area} className="gain" clipPath={`url(#${id}-above)`} />
                <polygon points={area} className="loss" clipPath={`url(#${id}-below)`} />
                <line x1="0" x2={W} y1={zeroY} y2={zeroY} className="zero" />
                <line x1={spotX} x2={spotX} y1="0" y2={H} className="spot" />
                <polyline points={line} className="pl" />
            </svg>
            <figcaption>
                <span>${lo.toFixed(0)}</span>
                <span>Price at expiration (now ${spot.toFixed(2)})</span>
                <span>${hi.toFixed(0)}</span>
            </figcaption>
        </figure>
    )
}