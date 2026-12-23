import { useLayoutEffect, useRef, useState } from 'react'
import type { RefObject } from 'react'
import { rowsInView, scrollToCentre, scrollToShow } from '@/lib/fixedRows'

interface FixedRowsOptions {
  rowHeight: number
  count: number
  /** The row the list opens on, in its middle. */
  startAt: number
}

export interface FixedRows {
  scrollerRef: RefObject<HTMLDivElement | null>
  /** The rows that show, [from, to). */
  inView: [number, number]
  /** Scrolls a row into view, as little as possible. */
  show: (index: number) => void
}

/** Which rows of a scrolling list of equal rows show. Nothing is drawn again while the same rows do. */
export function useFixedRows({ rowHeight, count, startAt }: FixedRowsOptions): FixedRows {
  const scrollerRef = useRef<HTMLDivElement>(null)
  const isPlaced = useRef(false)
  const [firstRow] = useState(startAt)
  const [inView, setInView] = useState<[number, number]>([0, 0])

  useLayoutEffect(() => {
    const scroller = scrollerRef.current
    if (!scroller) return
    if (!isPlaced.current) {
      isPlaced.current = true
      scroller.scrollTop = scrollToCentre(firstRow, { height: scroller.clientHeight, rowHeight, count })
    }
    const measure = (): void => {
      const [from, to] = rowsInView({ scrollTop: scroller.scrollTop, height: scroller.clientHeight, rowHeight, count })
      setInView((current) => (current[0] === from && current[1] === to ? current : [from, to]))
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(scroller)
    scroller.addEventListener('scroll', measure, { passive: true })
    return () => {
      observer.disconnect()
      scroller.removeEventListener('scroll', measure)
    }
  }, [rowHeight, count, firstRow])

  const show = (index: number): void => {
    const scroller = scrollerRef.current
    if (scroller) scroller.scrollTop = scrollToShow(index, { scrollTop: scroller.scrollTop, height: scroller.clientHeight, rowHeight })
  }

  return { scrollerRef, inView, show }
}
