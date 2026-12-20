import { useState } from 'react'

/**
 * A list's failure, kept while it tries again by itself (useAsync's retry clears the error and loads), so a row that
 * failed stays said as failed until an answer comes, instead of turning into placeholders on every retry and back.
 */
export function useStickyError(state: { error: string | null; loading: boolean }): string | null {
  const [last, setLast] = useState<string | null>(null)
  if (state.error !== null && state.error !== last) setLast(state.error)
  else if (state.error === null && !state.loading && last !== null) setLast(null)
  return state.error ?? (state.loading ? last : null)
}
