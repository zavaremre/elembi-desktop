import { useEffect, useEffectEvent, useRef, useSyncExternalStore } from 'react'

function subscribe(onChange: () => void): () => void {
  window.addEventListener('online', onChange)
  window.addEventListener('offline', onChange)
  return () => {
    window.removeEventListener('online', onChange)
    window.removeEventListener('offline', onChange)
  }
}

/**
 * Whether the system says this computer has a network, followed as it changes. Only "offline" is taken at its word:
 * an "online" network may still not reach the panel, which the requests themselves then say.
 */
export function useOnline(): boolean {
  return useSyncExternalStore(subscribe, () => navigator.onLine)
}

/**
 * Calls `onBack` once when the network comes back after the empty page said "no internet" (`active`): the page loads
 * what it lacks by itself, as it promised, with the same reload the page makes anyway. Armed while that page is up and
 * kept armed when it goes because the network came back: the browser's "online" reaches useOnline's listener first,
 * and React has already re-rendered without the page (and dropped any listener tied to it) before a later listener
 * runs. Leaving that page while still offline disarms it.
 */
export function useBackOnline(active: boolean, onBack: () => void): void {
  const armed = useRef(false)
  const back = useEffectEvent(onBack)

  useEffect(() => {
    if (active) armed.current = true
    else if (!navigator.onLine) armed.current = false
  }, [active])

  useEffect(() => {
    const handleOnline = (): void => {
      if (!armed.current) return
      armed.current = false
      back()
    }
    window.addEventListener('online', handleOnline)
    return () => window.removeEventListener('online', handleOnline)
  }, [])
}
