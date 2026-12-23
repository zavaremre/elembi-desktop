import { useEffect, useRef } from 'react'

export interface PageUnderPlayer {
  inert: boolean
  onFocus: (event: React.FocusEvent<HTMLElement>) => void
}

/**
 * The page behind the full player takes no keys: without this, Tab walks through posters nobody can see and never
 * reaches the player's buttons. Coming back, the keyboard goes on from where it was in the page.
 */
export function usePageUnderPlayer(isCovered: boolean): PageUnderPlayer {
  const focused = useRef<HTMLElement | null>(null)

  useEffect(() => {
    if (!isCovered) return
    return () => focused.current?.focus({ preventScroll: true })
  }, [isCovered])

  return {
    inert: isCovered,
    onFocus: (event) => {
      focused.current = event.target
    }
  }
}
