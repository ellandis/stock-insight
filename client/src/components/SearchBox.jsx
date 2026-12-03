import { useEffect, useState } from 'react'
import useDebounce from '../hooks/useDebounce'

export default function SearchBox({ onSelect, loading }) {
    const [query, setQuery] = useState('')
    const [results, setResults] = useState([])
    const [open, setOpen] = useState(false)
    const [active, setActive] = useState(-1) // highlighted row, -1 = none

    const debounced = useDebounce(query.trim(), 300)

    // Fetch suggestions whenever the debounced text changes.
    useEffect(() => {
        if (!debounced) {
            setResults([])
            return
        }
        const controller = new AbortController()

        fetch(`/api/search?q=${encodeURIComponent(debounced)}`, { signal: controller.signal })
            .then((res) => (res.ok ? res.json() : { results: [] }))
            .then((body) => {
                setResults(body.results)
                setActive(-1)
            })
            .catch((err) => {
                if (err.name !== 'AbortError') setResults([])
            })

        return () => controller.abort()
    }, [debounced])

    function choose(symbol) {
        setQuery(symbol)
        setOpen(false)
        onSelect(symbol)
    }

    function handleKeyDown(e) {
        if (!open || results.length === 0) return
        if (e.key === 'ArrowDown') {
            e.preventDefault()
            setActive((i) => Math.min(i + 1, results.length - 1))
        } else if (e.key === 'ArrowUp') {
            e.preventDefault()
            setActive((i) => Math.max(i - 1, -1))
        } else if (e.key === 'Escape') {
            setOpen(false)
        }
    }

    function handleSubmit(e) {
        e.preventDefault()
        const pick = open && active >= 0 ? results[active].symbol : query.trim().toUpperCase()
        if (pick) choose(pick)
    }

    return (
        <form className="search" onSubmit={handleSubmit}>
            <input
                value={query}
                onChange={(e) => {
                    setQuery(e.target.value)
                    setOpen(true)
                }}
                onKeyDown={handleKeyDown}
                onFocus={() => setOpen(true)}
                onBlur={() => setOpen(false)}
                placeholder="Search a company or ticker"
                autoComplete="off"
            />
            <button disabled={loading}>{loading ? 'Loading…' : 'Search'}</button>

            {open && results.length > 0 && (
                <ul className="suggestions">
                    {results.map((r, i) => (
                        <li
                            key={r.symbol}
                            className={i === active ? 'active' : ''}
                            onMouseDown={(e) => {
                                e.preventDefault()
                                choose(r.symbol)
                            }}
                        >
                            <strong>{r.symbol}</strong>
                            <span>{r.name}</span>
                        </li>
                    ))}
                </ul>
            )}
        </form>
    )
}