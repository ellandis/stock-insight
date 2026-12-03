import useFetch from '../hooks/useFetch'
import { timeAgo } from '../lib/format'

export default function NewsList({ symbol }) {
    const { data, loading, error } = useFetch(`/api/stocks/${encodeURIComponent(symbol)}/news`)
    const articles = (data?.articles ?? []).slice(0, 5)

    return (
        <section className="news">
            <h3>Latest news</h3>

            {loading && !data && <p className="muted">Loading news…</p>}
            {error && <p className="muted">News unavailable: {error}</p>}
            {!loading && !error && articles.length === 0 && (
                <p className="muted">No news in the past week.</p>
            )}

            <ul>
                {articles.map((a) => (
                    <li key={a.url}>
                        <a href={a.url} target="_blank" rel="noopener noreferrer">
                            {a.headline}
                        </a>
                        <p className="muted">
                            {a.source} · {timeAgo(a.publishedAt)}
                        </p>
                        {a.summary && <p className="summary">{a.summary}</p>}
                    </li>
                ))}
            </ul>
        </section>
    )
}