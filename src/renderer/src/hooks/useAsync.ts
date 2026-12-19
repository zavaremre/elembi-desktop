import { useEffect, useState } from 'react'
import { isCancelledError } from '@shared/cancelled'

export interface AsyncState<T> {
  data: T | null
  error: string | null
  loading: boolean
}

export interface AsyncOptions {
  /**
   * Tries a failed call again by itself, first after this many milliseconds, then twice as long each time up to
   * MAX_RETRY_DELAY_MS. Only for services that are not the panel (TMDB): the panel is never retried on its own.
   */
  retryAfterMs?: number
}

export const MAX_RETRY_DELAY_MS = 10 * 60_000
/**
 * A call called off on purpose (shared/cancelled.ts) is asked again quietly, first after this long, at most
 * CANCELLED_RETRIES times; it never shows as an error. A panel call never ends this way: the main process
 * turns its own time-out into a worded failure, so this sends the panel nothing more.
 */
export const CANCELLED_RETRY_MS = 1000
export const CANCELLED_RETRIES = 3

/** The wait before retry number [attempt] (0 = the first retry). */
export function retryDelay(firstMs: number, attempt: number): number {
  return Math.min(MAX_RETRY_DELAY_MS, firstMs * 2 ** attempt)
}

/** Runs once per deps change and keeps the error message around for the UI. */
export function useAsync<T>(fn: () => Promise<T>, deps: unknown[] = [], options: AsyncOptions = {}): AsyncState<T> {
  const [state, setState] = useState<AsyncState<T>>({ data: null, error: null, loading: true })
  /* Retries of the current deps; a deps change starts again from the first wait. */
  const [retry, setRetry] = useState({ deps, attempt: 0 })
  const attempt = retry.deps.length === deps.length && retry.deps.every((d, i) => Object.is(d, deps[i])) ? retry.attempt : 0
  const { retryAfterMs } = options

  useEffect(() => {
    let alive = true
    let timer: ReturnType<typeof setTimeout> | null = null
    setState((s) => ({ ...s, loading: true, error: null }))
    fn()
      .then((data) => alive && setState({ data, error: null, loading: false }))
      .catch((e: unknown) => {
        if (!alive) return
        if (isCancelledError(e)) {
          if (attempt < CANCELLED_RETRIES) {
            timer = setTimeout(() => setRetry({ deps, attempt: attempt + 1 }), retryDelay(CANCELLED_RETRY_MS, attempt))
          } else {
            setState((s) => ({ ...s, error: null, loading: false }))
          }
          return
        }
        setState({ data: null, error: e instanceof Error ? e.message : String(e), loading: false })
        if (retryAfterMs) {
          timer = setTimeout(() => setRetry({ deps, attempt: attempt + 1 }), retryDelay(retryAfterMs, attempt))
        }
      })
    return () => {
      alive = false
      if (timer) clearTimeout(timer)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, attempt])

  return state
}
