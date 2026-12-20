// @vitest-environment jsdom
import { renderHook } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { useStickyError } from './useStickyError'

describe('useStickyError', () => {
  it('keeps a failure while the list retries by itself, and drops it once an answer comes', () => {
    type State = { error: string | null; loading: boolean }
    const start: State = { error: null, loading: true }
    const { result, rerender } = renderHook((state: State) => useStickyError(state), { initialProps: start })
    expect(result.current).toBeNull()
    rerender({ error: 'TMDB', loading: false })
    expect(result.current).toBe('TMDB')
    /* useAsync's retry: error cleared, loading again. */
    rerender({ error: null, loading: true })
    expect(result.current).toBe('TMDB')
    rerender({ error: 'TMDB again', loading: false })
    expect(result.current).toBe('TMDB again')
    rerender({ error: null, loading: false })
    expect(result.current).toBeNull()
    rerender({ error: null, loading: true })
    expect(result.current).toBeNull()
  })
})
