import { useEffect, useRef, useState } from 'react'
import type { EpgEntry } from '@shared/types'

/** Enough of a channel's guide to find what is on: the main process starts it two hours back. */
const ROW_ENTRIES = 24
/** Rows that only pass by while the list scrolls are not read. */
const READ_AFTER_MS = 120
/** A row is read again after this long, as what was read runs out. */
const FRESH_MS = 15 * 60_000
/** Sooner for a row that had none: the guide may still have been on its way when it was read. */
const EMPTY_FRESH_MS = 2 * 60_000

/**
 * The guide of the rows in view, by channel; a channel not read yet is missing from it. Read from the XMLTV guide on
 * disk, never from the panel, and only for these rows: a list may hold a thousand channels.
 */
export function useRowGuide(channelIds: readonly number[], now: number): ReadonlyMap<number, EpgEntry[]> {
  const [guide, setGuide] = useState<ReadonlyMap<number, EpgEntry[]>>(new Map())
  /* Until when what was read of a channel holds. */
  const freshUntil = useRef(new Map<number, number>())
  const ids = channelIds.join(',')
  const period = Math.floor(now / EMPTY_FRESH_MS)

  useEffect(() => {
    if (!ids) return
    let isAlive = true
    const timer = window.setTimeout(() => {
      const at = Date.now()
      const due = ids.split(',').map(Number).filter((id) => (freshUntil.current.get(id) ?? 0) <= at)
      if (due.length === 0) return
      void Promise.all(
        due.map(async (id): Promise<[number, EpgEntry[]]> => [id, await window.elembi.iptv.guide(id, ROW_ENTRIES).catch(() => [])])
      ).then((read) => {
        if (!isAlive) return
        for (const [id, entries] of read) freshUntil.current.set(id, at + (entries.length > 0 ? FRESH_MS : EMPTY_FRESH_MS))
        setGuide((current) => new Map([...current, ...read]))
      })
    }, READ_AFTER_MS)
    return () => {
      isAlive = false
      window.clearTimeout(timer)
    }
  }, [ids, period])

  return guide
}
