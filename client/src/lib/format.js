const DASH = '—'
const isNum = (n) => typeof n === 'number' && Number.isFinite(n)

export function fmtPrice(n, currency = 'USD') {
    if (!isNum(n)) return DASH
    return new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(n)
}

export function fmtChange(n) {
    if (!isNum(n)) return DASH
    return `${n > 0 ? '+' : ''}${n.toFixed(2)}`
}

export function fmtPercent(n) {
    if (!isNum(n)) return DASH
    return `${n > 0 ? '+' : ''}${n.toFixed(2)}%`
}

export function fmtCompact(n, prefix = '') {
    if (!isNum(n)) return DASH
    const s = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 2 }).format(n)
    return prefix + s
}

export function fmtNumber(n, digits = 2) {
    return isNum(n) ? n.toFixed(digits) : DASH
}

export function timeAgo(iso) {
    if (!iso) return ''
    const seconds = (Date.now() - new Date(iso).getTime()) / 1000
    const rtf = new Intl.RelativeTimeFormat('en', { numeric: 'auto' })
    if (seconds < 3600) return rtf.format(-Math.round(seconds / 60), 'minute')
    if (seconds < 86400) return rtf.format(-Math.round(seconds / 3600), 'hour')
    return rtf.format(-Math.round(seconds / 86400), 'day')
}