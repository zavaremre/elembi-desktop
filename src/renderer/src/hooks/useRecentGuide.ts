import { useEffect, useState } from 'react'
import { nowNextAt } from '@/lib/recent'
import type { NowNext } from '@shared/types'

/** Enough of a channel's guide to find what is on and what follows. */
const GUIDE_ENTRIES = 6

/**
 * What the recent row's channels show now, from the XMLTV guide already on disk: never a request to the
 * panel, so opening the home screen costs the line nothing.
 */
export function useRecentGuide(channelIds: number[]): Map<number, NowNext> {
  const [guide, setGuide] = useState<Map<number, NowNext>>(new Map())
  const ids = channelIds.join(',')

  useEffect(() => {
    if (!ids) return
    let alive = true
    Promise.all(
      ids.split(',').map(async (id) => {
        const entries = await window.elembi.iptv.guide(Number(id), GUIDE_ENTRIES).catch(() => [])
        return [Number(id), nowNextAt(entries, Date.now())] as const
      })
    ).then((pairs) => {
      if (alive) setGuide(new Map(pairs))
    })
    return () => {
      alive = false
    }
  }, [ids])

  return guide
}
