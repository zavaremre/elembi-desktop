import { useCallback, useEffect, useState } from 'react'

/**
 * Makes a horizontal rail reachable with a mouse.
 *
 * The rails hide their scrollbar, and a wheel reports only a vertical delta
 * unless the pointing device can send a horizontal one. On a trackpad that is
 * fine; with an ordinary mouse — which is what most Linux and Windows machines
 * have — it left the rails with no way to scroll at all. These are the arrows
 * that give them one.
 *
 * The wheel is deliberately not hijacked: turning vertical scroll into
 * horizontal would stop the page scrolling whenever the cursor crossed a rail,
 * which is worse than the problem. Shift+wheel already scrolls sideways on
 * every platform.
 */

/* Sub-pixel layout can leave a scroller a fraction short of its own end. */
const EPSILON = 2
/* Enough to keep layout reads off the scroll path, short enough to feel live. */
const THROTTLE_MS = 60

/**
 * How far one press moves a rail: as many whole cards as it shows, so the next press starts where this one ended
 * and no card is left cut. A rail whose cards have no width yet moves by its own.
 */
function pageStep(node: HTMLElement): number {
  const cards = Array.from(node.children).filter((child): child is HTMLElement => child instanceof HTMLElement)
  const first = cards[0]
  const last = cards.at(-1)
  if (!first || !last || first === last) return node.clientWidth
  const slot = (last.offsetLeft - first.offsetLeft) / (cards.length - 1)
  return slot > 0 ? Math.max(1, Math.floor((node.clientWidth + EPSILON) / slot)) * slot : node.clientWidth
}

export interface RailScroll {
  /**
   * A callback ref, not a RefObject: the scroller is mounted only once the row
   * leaves its loading state, and an effect watching a stable ref object never
   * runs again to notice it arriving.
   */
  ref: (node: HTMLElement | null) => void
  canLeft: boolean
  canRight: boolean
  scroll: (direction: -1 | 1) => void
}

export function useRailScroll(): RailScroll {
  const [node, setNode] = useState<HTMLElement | null>(null)
  const [canLeft, setCanLeft] = useState(false)
  const [canRight, setCanRight] = useState(false)

  useEffect(() => {
    if (!node) {
      setCanLeft(false)
      setCanRight(false)
      return
    }

    let atStart = true
    const measure = (): void => {
      const max = node.scrollWidth - node.clientWidth
      atStart = node.scrollLeft <= EPSILON
      setCanLeft(!atStart)
      setCanRight(max > EPSILON && node.scrollLeft < max - EPSILON)
    }

    /*
     * Throttled on a timer: measuring reads layout, so it must not run once per
     * scroll event. The trailing call is the one that matters — it catches the
     * position the rail actually came to rest at, which a leading-edge throttle
     * would miss by however much was left in the last burst.
     */
    let last = 0
    let trailing = 0
    const schedule = (): void => {
      const now = performance.now()
      window.clearTimeout(trailing)
      if (now - last >= THROTTLE_MS) {
        last = now
        measure()
      }
      trailing = window.setTimeout(() => {
        last = performance.now()
        measure()
      }, THROTTLE_MS)
    }

    const size = new ResizeObserver(schedule)
    size.observe(node)
    const watchChildren = (): void => {
      for (const child of Array.from(node.children)) size.observe(child)
    }
    watchChildren()

    /*
     * Cards arrive after the data does, and each one widens the content. A card that arrives in front of the
     * first one (the last channel, joining the titles) would leave the rail on its second card: after a change
     * the browser snaps back to the card it was resting on, wherever that one now stands. A rail nobody has
     * moved stays at its start.
     */
    const content = new MutationObserver(() => {
      if (atStart) node.scrollLeft = 0
      watchChildren()
      schedule()
    })
    content.observe(node, { childList: true })

    measure()
    node.addEventListener('scroll', schedule, { passive: true })
    return () => {
      node.removeEventListener('scroll', schedule)
      size.disconnect()
      content.disconnect()
      window.clearTimeout(trailing)
    }
  }, [node])

  const scroll = useCallback(
    (direction: -1 | 1): void => {
      if (!node) return
      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      node.scrollBy({ left: direction * pageStep(node), behavior: reduce ? 'auto' : 'smooth' })
    },
    [node]
  )

  return { ref: setNode, canLeft, canRight, scroll }
}
