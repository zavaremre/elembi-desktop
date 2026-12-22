import { useEffect, useRef } from 'react'
import { scrollForDrag, thumbFor, type ScrollMetrics } from '@/lib/scrollThumb'

type PageScrollbarProps = {
  /** The page it belongs to; its own bar is hidden (.scroll-y). */
  page: React.RefObject<HTMLElement | null>
}

/**
 * The page's scrollbar, always there while the page is longer than the window, so the viewer can tell how
 * long it is. Drawn here rather than by the system: a system bar takes its width out of the page on Windows
 * (which moves the layout between a long page and a short one) and hides itself on macOS.
 *
 * It lies over the page's right edge below the header, clear of the header's buttons. Only the thumb takes
 * the pointer; the lane lets clicks through to a card that runs off the edge. Hidden from screen readers and
 * the Tab key: the page scrolls with the keyboard on its own.
 */
export function PageScrollbar({ page }: PageScrollbarProps): React.JSX.Element {
  const lane = useRef<HTMLDivElement>(null)
  const thumb = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const scroller = page.current
    const track = lane.current
    const handle = thumb.current
    if (!scroller || !track || !handle) return

    const measure = (): ScrollMetrics => ({
      viewport: scroller.clientHeight,
      content: scroller.scrollHeight,
      scrollTop: scroller.scrollTop,
      track: track.clientHeight
    })

    const draw = (): void => {
      const place = thumbFor(measure())
      handle.hidden = !place
      if (!place) return
      handle.style.height = `${place.size}px`
      handle.style.transform = `translateY(${place.offset}px)`
    }

    /* The page is swapped under the header when a section opens, so what is measured is swapped with it. */
    const sizes = new ResizeObserver(draw)
    const observeContent = (): void => {
      sizes.disconnect()
      sizes.observe(scroller)
      sizes.observe(track)
      for (const child of scroller.children) sizes.observe(child)
      draw()
    }
    const children = new MutationObserver(observeContent)
    children.observe(scroller, { childList: true })
    observeContent()

    let grip: { pointer: number; y: number; scrollTop: number } | null = null
    const handleDown = (event: PointerEvent): void => {
      if (event.button !== 0) return
      event.preventDefault()
      handle.setPointerCapture(event.pointerId)
      handle.dataset.dragging = ''
      grip = { pointer: event.pointerId, y: event.clientY, scrollTop: scroller.scrollTop }
    }
    const handleMove = (event: PointerEvent): void => {
      if (!grip || event.pointerId !== grip.pointer) return
      scroller.scrollTop = grip.scrollTop + scrollForDrag(event.clientY - grip.y, handle.offsetHeight, measure())
    }
    const handleRelease = (): void => {
      grip = null
      delete handle.dataset.dragging
    }
    /* The bar lies beside the page rather than in it, so a wheel turned over the thumb is handed on. */
    const handleWheel = (event: WheelEvent): void => {
      scroller.scrollTop += event.deltaY
    }

    scroller.addEventListener('scroll', draw, { passive: true })
    handle.addEventListener('pointerdown', handleDown)
    handle.addEventListener('pointermove', handleMove)
    handle.addEventListener('lostpointercapture', handleRelease)
    handle.addEventListener('wheel', handleWheel, { passive: true })
    return () => {
      sizes.disconnect()
      children.disconnect()
      scroller.removeEventListener('scroll', draw)
      handle.removeEventListener('pointerdown', handleDown)
      handle.removeEventListener('pointermove', handleMove)
      handle.removeEventListener('lostpointercapture', handleRelease)
      handle.removeEventListener('wheel', handleWheel)
    }
  }, [page])

  return (
    <div ref={lane} className="page-scrollbar" aria-hidden="true">
      <div ref={thumb} hidden className="page-scrollbar-thumb nodrag" />
    </div>
  )
}
