import { useCallback, useEffect, useRef } from 'react'

interface Settled {
  /** Runs [action] once nothing else was asked for the whole delay; an earlier one still waiting is dropped. */
  settle: (action: () => void) => void
  cancel: () => void
}

/** Waits for the viewer to stop choosing before acting on the last choice. Nothing runs after the page is gone. */
export function useSettled(delayMs: number): Settled {
  const timer = useRef<number | undefined>(undefined)
  const cancel = useCallback((): void => window.clearTimeout(timer.current), [])
  const settle = useCallback(
    (action: () => void): void => {
      window.clearTimeout(timer.current)
      timer.current = window.setTimeout(action, delayMs)
    },
    [delayMs]
  )
  useEffect(() => cancel, [cancel])
  return { settle, cancel }
}
