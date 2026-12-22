import { useEffect, useRef, useState } from 'react'

interface InfiniteScrollOptions {
  onMore: () => void
  /** Pass false while a page is in flight, or the observer fires repeatedly. */
  enabled: boolean
  /**
   * How many cards are drawn. The observer only reports a change, so an end that is still in view after a page
   * was added (a tall window, or Back returning far down the list) would never be reported again; asking anew
   * whenever this grows gets a fresh answer. Leave it out where [enabled] already goes off between pages.
   */
  drawn?: number
  /** The app scrolls inside this element, not the viewport. */
  rootId?: string
}

const ROOT_MARGIN = '700px 0px'

/** Returns a ref callback for the sentinel placed after the last row of a list. */
export function useInfiniteScroll({ onMore, enabled, drawn, rootId = 'page' }: InfiniteScrollOptions): (node: HTMLElement | null) => void {
  const [sentinel, setSentinel] = useState<HTMLElement | null>(null)
  const callback = useRef(onMore)
  callback.current = onMore

  useEffect(() => {
    if (!sentinel || !enabled) return
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) callback.current()
      },
      { root: document.getElementById(rootId), rootMargin: ROOT_MARGIN }
    )
    observer.observe(sentinel)
    return () => observer.disconnect()
  }, [sentinel, enabled, drawn, rootId])

  return setSentinel
}
