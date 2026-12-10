import { useEffect, useState } from 'react'
import type { LineHealth } from '@shared/types'

/** The subscription line's state as the main process keeps it, followed as it changes. */
export function useLineHealth(): LineHealth {
  const [health, setHealth] = useState<LineHealth>({ state: 'ok' })

  useEffect(() => {
    let current = true
    const stop = window.elembi.iptv.onHealth(setHealth)
    window.elembi.iptv
      .health()
      .then((initial) => current && setHealth(initial))
      /* Without an answer the notice stays hidden; the toast still reports a failed connection. */
      .catch(() => undefined)
    return () => {
      current = false
      stop()
    }
  }, [])

  return health
}
