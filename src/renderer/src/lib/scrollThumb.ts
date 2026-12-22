/** The thumb never gets smaller than this, however long the page is: it has to stay easy to grab. */
export const MIN_THUMB_PX = 48

export type ScrollMetrics = {
  /** The visible height of the page. */
  viewport: number
  /** The whole height of its content. */
  content: number
  scrollTop: number
  /** The height of the lane the thumb runs in. */
  track: number
}

export type Thumb = { size: number; offset: number }

/** Where the page's thumb sits and how long it is; null when the page fits and there is nothing to scroll. */
export function thumbFor({ viewport, content, scrollTop, track }: ScrollMetrics): Thumb | null {
  const range = content - viewport
  if (range <= 1 || viewport <= 0 || track <= MIN_THUMB_PX) return null
  const size = Math.max(MIN_THUMB_PX, (viewport / content) * track)
  /* macOS reports a scroll position past either end while the page bounces. */
  const share = Math.min(1, Math.max(0, scrollTop / range))
  return { size, offset: share * (track - size) }
}

/** How far the page moves when the thumb is dragged by `distance`. */
export function scrollForDrag(distance: number, size: number, { viewport, content, track }: Omit<ScrollMetrics, 'scrollTop'>): number {
  const room = track - size
  return room > 0 ? (distance / room) * (content - viewport) : 0
}
