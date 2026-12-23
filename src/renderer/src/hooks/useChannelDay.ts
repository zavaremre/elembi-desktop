import { useEffect, useState } from 'react'
import type { EpgEntry } from '@shared/types'

/** Two days of half-hour programmes. The main process reads them from the guide on disk, whatever their number. */
const DAY_ENTRIES = 96
/** Read again this often: a page may stay open all evening, or have opened before the guide was there. */
const REREAD_MS = 2 * 60_000

/** The selected channel's guide from two hours back on; null while it is read, empty when the channel has none. */
export function useChannelDay(channelId: number | null, now: number): EpgEntry[] | null {
  const [day, setDay] = useState<{ id: number; entries: EpgEntry[] } | null>(null)
  const period = Math.floor(now / REREAD_MS)

  useEffect(() => {
    if (channelId === null) return
    let isAlive = true
    window.elembi.iptv
      .guide(channelId, DAY_ENTRIES)
      .catch(() => [])
      .then((entries) => {
        if (isAlive) setDay({ id: channelId, entries })
      })
    return () => {
      isAlive = false
    }
  }, [channelId, period])

  return day && day.id === channelId ? day.entries : null
}
