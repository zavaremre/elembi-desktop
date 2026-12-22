import { useLayoutEffect, type RefObject } from 'react'
import type { Visit } from './useViewStack'

/** How long a page that is still filling in is given to grow back to the place it was left at. */
export const RESTORE_LIMIT_MS = 2000
/** Anything the viewer does to the page themselves ends the wait: the place is theirs from then on. */
const VIEWER_EVENTS = ['wheel', 'touchstart', 'pointerdown', 'keydown'] as const

/**
 * Puts the app's scroller where each showing of a page should stand: at the top when it is opened, where it was
 * left when Back returns to it. A page whose lists come in a moment later (a grid that draws its next rows on
 * the way down) is not tall enough at first, so the place is tried again on each frame for a short while.
 */
export function usePageScroll(page: RefObject<HTMLElement | null>, { id, scroll }: Visit): void {
  useLayoutEffect(() => {
    const scroller = page.current
    if (!scroller) return

    /* A fractional scroll position may come back rounded, hence the pixel. */
    const place = (): boolean => {
      scroller.scrollTop = scroll
      return scroller.scrollTop >= scroll - 1
    }
    if (place()) return

    const deadline = performance.now() + RESTORE_LIMIT_MS
    let frame = 0
    const stop = (): void => {
      window.cancelAnimationFrame(frame)
      for (const type of VIEWER_EVENTS) window.removeEventListener(type, stop, true)
    }
    const retry = (): void => {
      if (place() || performance.now() > deadline) stop()
      else frame = window.requestAnimationFrame(retry)
    }
    frame = window.requestAnimationFrame(retry)
    for (const type of VIEWER_EVENTS) window.addEventListener(type, stop, { capture: true, passive: true })
    return stop
  }, [page, id, scroll])
}
