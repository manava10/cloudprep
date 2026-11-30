import { act, renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { clearCache, invalidateCache, primeCache, takeCached, useLoad } from './cache'

describe('cache and useLoad', () => {
  beforeEach(() => {
    clearCache()
  })

  it('primes, takes, and invalidates cached keys by prefix', () => {
    primeCache('cert:1', { code: 'CLF-C02' })
    primeCache('cert:2', { code: 'SAA-C03' })
    primeCache('dashboard', { completedAttempts: 3 })

    expect(takeCached('cert:1')).toEqual({ code: 'CLF-C02' })
    invalidateCache('cert:')
    expect(takeCached('cert:2')).toBeUndefined()
    expect(takeCached('dashboard')).toEqual({ completedAttempts: 3 })
  })

  it('deduplicates concurrent in-flight requests sharing a cache key', async () => {
    let resolveReq
    const fetcher = vi.fn(
      () =>
        new Promise((res) => {
          resolveReq = res
        }),
    )

    const a = renderHook(() => useLoad(fetcher, [], 'shared-key'))
    const b = renderHook(() => useLoad(fetcher, [], 'shared-key'))

    expect(fetcher).toHaveBeenCalledTimes(1)
    await act(async () => {
      resolveReq({ ok: true })
    })

    await waitFor(() => expect(a.result.current.data).toEqual({ ok: true }))
    expect(b.result.current.data).toEqual({ ok: true })
  })

  it('returns cached data immediately without refetching when revalidate is false', async () => {
    primeCache('result:99', { score: 850 })
    const fetcher = vi.fn().mockResolvedValue({ score: 900 })

    const { result } = renderHook(() => useLoad(fetcher, [], 'result:99', { revalidate: false }))
    expect(result.current.loading).toBe(false)
    expect(result.current.data).toEqual({ score: 850 })
    expect(fetcher).not.toHaveBeenCalled()
  })
})
