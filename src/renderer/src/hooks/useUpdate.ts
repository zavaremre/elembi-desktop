import { useCallback, useEffect, useState } from 'react'
import type { UpdateInfo } from '@shared/types'

const STORAGE_KEY = 'elembi.updateDismissed'

/** Whether the viewer said "not now" to this version, read where storage may throw. */
function wasDismissed(version: string): boolean {
  try {
    return window.localStorage.getItem(STORAGE_KEY) === version
  } catch {
    /* Private windows and locked-down profiles throw; the toast still shows. */
    return false
  }
}

/**
 * A newer release and how far this copy is with it, for the toast.
 *
 * Shown when a release can only be downloaded by hand, and again once a
 * self-update is ready to install; the download in between stays out of the
 * way. "Not now" is kept per version: it should not silence the next one. It
 * lives in this browser's storage because it is a preference about one
 * screen, not state worth a file.
 */
export function useUpdate(enabled: boolean): {
  update: UpdateInfo | null
  dismiss: () => void
  install: () => void
} {
  const [update, setUpdate] = useState<UpdateInfo | null>(null)
  const [dismissed, setDismissed] = useState<string | null>(null)

  useEffect(() => {
    if (!enabled) {
      setUpdate(null)
      return
    }
    let alive = true
    const unsubscribe = window.elembi.app.onUpdate((info) => alive && setUpdate(info))
    window.elembi.app
      .update()
      .then((info) => alive && setUpdate((now) => now ?? info))
      /* A check that could not run is not news. */
      .catch(() => undefined)
    return () => {
      alive = false
      unsubscribe()
    }
  }, [enabled])

  const dismiss = useCallback((): void => {
    if (!update) return
    setDismissed(`${update.state}:${update.version}`)
    /* A ready update installs on quit anyway, so only the hand-download is remembered across launches. */
    if (update.state !== 'notify') return
    try {
      window.localStorage.setItem(STORAGE_KEY, update.version)
    } catch {
      /* Then it asks again next launch, which is the harmless failure. */
    }
  }, [update])

  const install = useCallback((): void => {
    void window.elembi.app.installUpdate().catch(() => undefined)
  }, [])

  const visible =
    update &&
    update.state !== 'downloading' &&
    dismissed !== `${update.state}:${update.version}` &&
    !(update.state === 'notify' && wasDismissed(update.version))
      ? update
      : null

  return { update: visible, dismiss, install }
}
