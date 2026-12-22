import { useCallback, useSyncExternalStore } from 'react'

/** Whether a media query holds, kept up with the window. For what CSS alone cannot decide: which blocks are drawn at all. */
export function useMediaQuery(query: string): boolean {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const list = window.matchMedia(query)
      list.addEventListener('change', onChange)
      return () => list.removeEventListener('change', onChange)
    },
    [query]
  )
  return useSyncExternalStore(subscribe, () => window.matchMedia(query).matches)
}
