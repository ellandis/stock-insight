import { useEffect, useState } from 'react'

// Fetches JSON from `url` and returns { data, loading, error }.
// Re-fetches whenever `url` changes; pass null to skip fetching.
export default function useFetch(url) {
    const [state, setState] = useState({ data: null, loading: Boolean(url), error: '' })

    useEffect(() => {
        if (!url) {
            setState({ data: null, loading: false, error: '' })
            return
        }
        const controller = new AbortController()
        setState((s) => ({ ...s, loading: true, error: '' }))

        fetch(url, { signal: controller.signal })
            .then(async (res) => {
                const body = await res.json().catch(() => ({}))
                if (!res.ok) throw new Error(body.error || `HTTP ${res.status}`)
                return body
            })
            .then((data) => setState({ data, loading: false, error: '' }))
            .catch((err) => {
                if (err.name !== 'AbortError') setState({ data: null, loading: false, error: err.message })
            })

        return () => controller.abort()
    }, [url])

    return state
}

