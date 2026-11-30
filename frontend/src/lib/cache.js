import { useCallback, useEffect, useRef, useState } from 'react'

/*
 * In-memory SWR cache with request deduplication and AbortController support.
 * Pages you've already visited open immediately and refresh in the background.
 */
const cache = new Map() // key -> { data, ts }
const inflight = new Map() // key -> Promise

/** Store data under a key, e.g. after submitting a test we already have its result. */
export function primeCache(key, data) {
  cache.set(key, { data, ts: Date.now() })
}

/** Drop cached entries whose key starts with any of the prefixes (e.g. after a mutation). */
export function invalidateCache(...prefixes) {
  for (const k of [...cache.keys()]) {
    if (prefixes.some((p) => k.startsWith(p))) cache.delete(k)
  }
}

/** Read and remove a one-time cached value (e.g. a test session handed from one page to the next). */
export function takeCached(key) {
  const entry = cache.get(key)
  // Removed shortly after, not immediately: React's dev StrictMode runs effects twice in a row.
  if (entry !== undefined) setTimeout(() => cache.delete(key), 1000)
  return entry?.data
}

export function clearCache() {
  cache.clear()
  inflight.clear()
}

function readCached(key, maxAgeMs) {
  if (!key || !cache.has(key)) return null
  const entry = cache.get(key)
  if (maxAgeMs != null && Date.now() - entry.ts > maxAgeMs) return null
  return entry.data
}

/**
 * const { data, error, loading, refreshing, staleError, reload, setData } = useLoad(
 *   ({ signal }) => api.x({ signal }), [deps], 'cache-key', { revalidate: true, maxAgeMs }
 * )
 * Supports AbortSignal cancellation, concurrent in-flight deduplication by key, and SWR revalidation.
 */
export function useLoad(fn, deps = [], key, { revalidate = true, maxAgeMs } = {}) {
  const initial = readCached(key, maxAgeMs)
  const [state, setState] = useState({
    data: initial,
    error: null,
    staleError: null,
    loading: initial == null,
    refreshing: false,
  })
  const [tick, setTick] = useState(0)
  const depsKey = JSON.stringify(deps)
  const lastKey = useRef(depsKey)
  const fnRef = useRef(fn)
  useEffect(() => {
    fnRef.current = fn
  })

  useEffect(() => {
    let alive = true
    const controller = new AbortController()
    const sameDeps = lastKey.current === depsKey
    lastKey.current = depsKey
    const cached = readCached(key, maxAgeMs)

    setState((s) => {
      if (cached != null) return { data: cached, loading: false, refreshing: revalidate || tick > 0, error: null, staleError: null }
      return sameDeps && s.data != null
        ? { ...s, refreshing: true, error: null, staleError: null }
        : { data: null, loading: true, refreshing: false, error: null, staleError: null }
    })

    if (cached != null && !revalidate && tick === 0) {
      return () => {
        alive = false
      }
    }

    const runFetch = () => {
      // Deduplicate concurrent fetches for the same cache key (only when not manually reloaded).
      if (key && tick === 0 && inflight.has(key)) {
        return inflight.get(key)
      }
      let p
      try {
        p = Promise.resolve(fnRef.current({ signal: controller.signal }))
      } catch (err) {
        p = Promise.reject(err)
      }
      const tracked = p.finally(() => {
        if (key && inflight.get(key) === tracked) inflight.delete(key)
      })
      if (key) inflight.set(key, tracked)
      return tracked
    }

    runFetch()
      .then((data) => {
        if (key) cache.set(key, { data, ts: Date.now() })
        if (alive) setState({ data, error: null, staleError: null, loading: false, refreshing: false })
      })
      .catch((error) => {
        if (!alive || error?.code === 'ABORTED') return
        // Keep showing cached data if a background refresh fails, while surfacing staleError.
        setState((s) =>
          s.data != null
            ? { ...s, loading: false, refreshing: false, staleError: error }
            : { data: null, error, staleError: null, loading: false, refreshing: false },
        )
      })

    return () => {
      alive = false
      if (!key) controller.abort()
    }
  }, [depsKey, tick, key, revalidate, maxAgeMs])

  const reload = useCallback(() => setTick((t) => t + 1), [])
  const setData = useCallback(
    (updater) =>
      setState((s) => {
        const data = typeof updater === 'function' ? updater(s.data) : updater
        if (key) cache.set(key, { data, ts: Date.now() })
        return { ...s, data }
      }),
    [key],
  )
  return { ...state, reload, setData }
}
