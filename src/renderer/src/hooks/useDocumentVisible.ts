import { useSyncExternalStore } from 'react'

function subscribe(onChange: () => void): () => void {
  document.addEventListener('visibilitychange', onChange)
  return () => document.removeEventListener('visibilitychange', onChange)
}

/* Only "hidden" counts: a window minimised, hidden, or on macOS fully covered by other windows. */
const isVisible = (): boolean => document.visibilityState !== 'hidden'

/** False while the window cannot be seen, so work that only paints (a slide turning) can wait for it. */
export function useDocumentVisible(): boolean {
  return useSyncExternalStore(subscribe, isVisible)
}
