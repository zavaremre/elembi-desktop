import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { DRAG_THRESHOLD_PX, NO_OVERFLOW, chipEdges, chipKeyTarget, stepTarget, wheelPixels, wheelToRow, type ChipEdges } from '@/lib/chipScroll'

/** Marks the row's chips, the buttons the arrow keys move between. */
export const CHIP_ATTRIBUTE = 'data-chip'

type ChipScroller = {
  /** Put on the row's own scrolling element. */
  ref: React.RefObject<HTMLDivElement | null>
  edges: ChipEdges
  /** Moves the row most of a visible width back (-1) or on (1). */
  step: (direction: -1 | 1) => void
  onKeyDown: (event: React.KeyboardEvent<HTMLDivElement>) => void
  onFocus: (event: React.FocusEvent<HTMLDivElement>) => void
  onPointerDown: (event: React.PointerEvent<HTMLDivElement>) => void
}

const reducedMotion = (): boolean => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * A row of chips that scrolls sideways (lib/chipScroll.ts): the trackpad's own sideways swipe, the mouse wheel turned
 * sideways while the row can still move, a drag with the mouse (a press that moves less than a few px stays a click),
 * the arrow keys, Home and End between chips (each brought into view), and the arrow buttons the edges report.
 */
export function useChipScroller(): ChipScroller {
  const ref = useRef<HTMLDivElement>(null)
  const [edges, setEdges] = useState<ChipEdges>(NO_OVERFLOW)
  const edgesRef = useRef(edges)
  edgesRef.current = edges

  const measure = (): void => {
    const row = ref.current
    if (!row) return
    const next = chipEdges(row.scrollLeft, row.clientWidth, row.scrollWidth)
    const current = edgesRef.current
    if (next.overflowing !== current.overflowing || next.atStart !== current.atStart || next.atEnd !== current.atEnd) setEdges(next)
  }

  /* The chips change with the day and the sport (counts, sports with games), and the row's width with the window. */
  useLayoutEffect(measure)

  useEffect(() => {
    const row = ref.current
    if (!row) return
    const onScroll = (): void => measure()
    const onWheel = (event: WheelEvent): void => {
      const dx = wheelPixels(event.deltaX, event.deltaMode, row.clientWidth)
      const dy = wheelPixels(event.deltaY, event.deltaMode, row.clientWidth)
      const by = wheelToRow(dx, dy, chipEdges(row.scrollLeft, row.clientWidth, row.scrollWidth))
      if (by === null) return
      event.preventDefault()
      row.scrollLeft += by
    }
    const observer = new ResizeObserver(() => measure())
    observer.observe(row)
    row.addEventListener('scroll', onScroll, { passive: true })
    // Not passive: a vertical turn the row takes must not scroll the page as well.
    row.addEventListener('wheel', onWheel, { passive: false })
    return () => {
      observer.disconnect()
      row.removeEventListener('scroll', onScroll)
      row.removeEventListener('wheel', onWheel)
    }
    /* Once: measure reads only refs. */
  }, [])

  const step = (direction: -1 | 1): void => {
    const row = ref.current
    if (!row) return
    row.scrollTo({ left: stepTarget(row.scrollLeft, row.clientWidth, row.scrollWidth, direction), behavior: reducedMotion() ? 'auto' : 'smooth' })
  }

  const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>): void => {
    const chips = [...event.currentTarget.querySelectorAll<HTMLElement>(`[${CHIP_ATTRIBUTE}]`)]
    const index = chips.findIndex((chip) => chip === document.activeElement)
    if (index < 0) return
    const target = chipKeyTarget(event.key, index, chips.length)
    if (target === null) return
    event.preventDefault()
    chips[target]?.focus()
  }

  /*
   * The focused chip comes clear of the faded ends and the arrow buttons over them (scroll-padding on the row); the
   * first and the last take the row to its end, where that end's arrow goes.
   */
  const onFocus = (event: React.FocusEvent<HTMLDivElement>): void => {
    const row = event.currentTarget
    const chip = event.target
    if (!(chip instanceof HTMLElement) || chip === row) return
    const behavior = reducedMotion() ? 'auto' : 'smooth'
    const chips = row.querySelectorAll(`[${CHIP_ATTRIBUTE}]`)
    if (chip === chips[0]) row.scrollTo({ left: 0, behavior })
    else if (chip === chips[chips.length - 1]) row.scrollTo({ left: row.scrollWidth, behavior })
    else chip.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior })
  }

  const onPointerDown = (event: React.PointerEvent<HTMLDivElement>): void => {
    const row = event.currentTarget
    if (event.pointerType !== 'mouse' || event.button !== 0 || !edgesRef.current.overflowing) return
    const startX = event.clientX
    const startLeft = row.scrollLeft
    let dragging = false
    const onMove = (move: PointerEvent): void => {
      const dx = move.clientX - startX
      if (!dragging && Math.abs(dx) < DRAG_THRESHOLD_PX) return
      if (!dragging) {
        dragging = true
        row.setPointerCapture(move.pointerId)
        row.style.cursor = 'grabbing'
      }
      row.scrollLeft = startLeft - dx
    }
    const onUp = (up: PointerEvent): void => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onUp)
      row.style.cursor = ''
      if (row.hasPointerCapture(up.pointerId)) row.releasePointerCapture(up.pointerId)
      if (!dragging) return
      // The release after a drag is no press on the chip under it.
      const swallow = (click: MouseEvent): void => {
        click.stopPropagation()
        click.preventDefault()
      }
      row.addEventListener('click', swallow, { capture: true, once: true })
      window.setTimeout(() => row.removeEventListener('click', swallow, { capture: true }), 0)
    }
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onUp)
  }

  return { ref, edges, step, onKeyDown, onFocus, onPointerDown }
}
