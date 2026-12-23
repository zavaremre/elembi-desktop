import { useState } from 'react'

/**
 * Whether a list is still waited for the first time. A failed TMDB list is asked again by itself (useAsync), and a
 * placeholder must not come back over the page each time it is.
 */
export function useFirstAnswer(loading: boolean): boolean {
  const [isSettled, setIsSettled] = useState(!loading)
  if (!loading && !isSettled) setIsSettled(true)
  return loading && !isSettled
}
