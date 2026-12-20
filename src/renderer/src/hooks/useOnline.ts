import { useEffect, useEffectEvent, useRef, useState, useSyncExternalStore } from 'react'
import { mayReloadOnReconnect } from '@/lib/pageProblem'
import type { LineHealth } from '@shared/types'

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
 * Reloads the page once when the network comes back after the empty page said "no internet" (`active`), if
 * mayReloadOnReconnect allows it (the line not held, at most once in ten minutes), and says when it last did, for the
 * offline notice's wording. Armed while that page is up and kept armed when it goes because the network came back: the
 * browser's "online" reaches useOnline's listener first, and React has already re-rendered without the page (and
 * dropped any listener tied to it) before a later listener runs. Leaving that page while still offline disarms it.
 * When it may not reload, the page underneath keeps its "Tekrar dene".
 */
export function useBackOnline(active: boolean, line: LineHealth, onBack: () => void): number | null {
  const armed = useRef(false)
  const [reloadedAt, setReloadedAt] = useState<number | null>(null)
  const back = useEffectEvent(() => {
    const now = Date.now()
    if (!mayReloadOnReconnect({ line, now, reloadedAt })) return
    setReloadedAt(now)
    onBack()
  })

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

  return reloadedAt
}
