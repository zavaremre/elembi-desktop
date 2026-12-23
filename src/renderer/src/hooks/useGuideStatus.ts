import { useCallback, useEffect, useRef, useState } from 'react'
import type { GuideStatus } from '@shared/guideStatus'
import { useLineHealth } from './useLineHealth'

export interface GuideStatusControls {
  /** Null until the first answer. */
  status: GuideStatus | null
  refresh: () => void
}

/**
 * The programme guide the app keeps, for Settings: read again as the line's state changes, never downloaded for it.
 * [onNewGuide] runs when a newer guide came while Settings was open, so what was read from the old one is read again.
 */
export function useGuideStatus(onNewGuide: () => void): GuideStatusControls {
  const [status, setStatus] = useState<GuideStatus | null>(null)
  const health = useLineHealth()
  const shown = useRef<GuideStatus | null>(null)
  /* Only the newest reading counts: one that began before a refresh says less than its answer. */
  const reading = useRef(0)

  const announce = useRef(onNewGuide)
  useEffect(() => {
    announce.current = onNewGuide
  }, [onNewGuide])

  const read = useCallback(async (settled: Promise<GuideStatus> | null): Promise<void> => {
    const mine = ++reading.current
    const show = (next: GuideStatus): void => {
      if (mine !== reading.current) return
      const isNew = shown.current !== null && next.fetchedAt !== shown.current.fetchedAt
      shown.current = next
      setStatus(next)
      if (isNew) announce.current()
    }
    try {
      const now = await window.elembi.iptv.guideStatus()
      show(now)
      if (settled || now.isDownloading) show(await (settled ?? window.elembi.iptv.guideStatus(true)))
    } catch (error: unknown) {
      console.warn('[guide] could not read its state:', error)
    }
  }, [])

  useEffect(() => {
    void read(null)
    return () => {
      reading.current++
    }
  }, [read, health])

  const refresh = (): void => {
    /* Asked first, read next: the reading then finds the download under way and the row says so. */
    void read(window.elembi.iptv.refreshGuide())
  }

  return { status, refresh }
}
