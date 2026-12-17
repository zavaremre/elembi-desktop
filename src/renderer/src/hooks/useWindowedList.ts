import { useEffect, useRef, useState } from 'react'
import { offsetsOf, visibleRange } from '@/lib/sportBoard'

/** How far above and below the window items are drawn, so a quick scroll never shows a gap. */
const OVERSCAN_PX = 900

type WindowedList = {
  /** Put on the list's own element, which holds the items absolutely at their offsets. */
  listRef: React.RefObject<HTMLDivElement | null>
  offsets: number[]
  /** The items to draw, [from, to). */
  range: [number, number]
}

/**
 * A list of hundreds of rows of known heights inside the app's scroller (#page), drawing only those near
 * the window. The range is set only when it changes, so scrolling re-renders the list a row at a time.
 */
export function useWindowedList(heights: readonly number[], rootId = 'page'): WindowedList {
  const listRef = useRef<HTMLDivElement>(null)
  const offsets = offsetsOf(heights)
  const offsetsRef = useRef(offsets)
  offsetsRef.current = offsets
  const [range, setRange] = useState<[number, number]>([0, Math.min(heights.length, 20)])
  const total = offsets.at(-1) ?? 0

  useEffect(() => {
    const page = document.getElementById(rootId)
    const list = listRef.current
    if (!page || !list) return
    let frame = 0
    const update = (): void => {
      frame = 0
      const top = page.getBoundingClientRect().top - list.getBoundingClientRect().top
      const [from, to] = visibleRange(offsetsRef.current, top - OVERSCAN_PX, top + page.clientHeight + OVERSCAN_PX)
      setRange((current) => (current[0] === from && current[1] === to ? current : [from, to]))
    }
    const schedule = (): void => {
      if (!frame) frame = window.requestAnimationFrame(update)
    }
    update()
    page.addEventListener('scroll', schedule, { passive: true })
    window.addEventListener('resize', schedule)
    return () => {
      page.removeEventListener('scroll', schedule)
      window.removeEventListener('resize', schedule)
      if (frame) window.cancelAnimationFrame(frame)
    }
    /* The list's length and height change what is near the window as much as a scroll does. */
  }, [rootId, heights.length, total])

  return { listRef, offsets, range }
}
