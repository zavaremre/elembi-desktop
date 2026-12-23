import { useEffect, useRef, useState } from 'react'

export interface SubtitleDelay {
  /** Above zero the lines come later, below it sooner. */
  seconds: number
  /** True while the value is the one kept from last time rather than one set now. */
  isRemembered: boolean
  canLess: boolean
  canMore: boolean
  nudge: (by: number) => void
  reset: () => void
}

interface HeldDelay {
  key: string
  seconds: number
  isRemembered: boolean
}

const SAVE_DEBOUNCE_MS = 500

/**
 * How far a title's subtitles are moved, kept under the title's key. The value is held with the key it belongs to,
 * so the delay of the last title never shows on the next one while the store is still answering.
 */
export function useSubtitleDelay(key: string, limit = Infinity): SubtitleDelay {
  const [held, setHeld] = useState<HeldDelay | null>(null)
  const pendingSave = useRef<{ timer: number; save: () => void } | null>(null)
  const current = held?.key === key ? held : null
  const seconds = current?.seconds ?? 0

  useEffect(() => {
    let isAlive = true
    window.elembi.subs
      .sync(key)
      .then(({ delay }) => {
        if (!isAlive) return
        /* A step made before the answer came stands. */
        setHeld((now) => (now?.key === key ? now : { key, seconds: delay, isRemembered: delay !== 0 }))
      })
      .catch(() => undefined)
    return () => {
      isAlive = false
      /* A step made just before the title or the player closes is written then, not dropped with the timer. */
      if (!pendingSave.current) return
      window.clearTimeout(pendingSave.current.timer)
      pendingSave.current.save()
    }
  }, [key])

  const change = (next: number): void => {
    setHeld({ key, seconds: next, isRemembered: false })
    if (pendingSave.current) window.clearTimeout(pendingSave.current.timer)
    const save = (): void => {
      pendingSave.current = null
      window.elembi.subs.saveSync(key, { delay: next }).catch(() => undefined)
    }
    /* Steps come in runs, so the write waits for the last one. */
    pendingSave.current = { timer: window.setTimeout(save, SAVE_DEBOUNCE_MS), save }
  }

  return {
    seconds,
    isRemembered: current?.isRemembered ?? false,
    canLess: seconds > -limit,
    canMore: seconds < limit,
    nudge: (by) => change(Math.min(limit, Math.max(-limit, Math.round((seconds + by) * 100) / 100))),
    reset: () => change(0)
  }
}
