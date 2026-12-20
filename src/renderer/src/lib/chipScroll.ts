/*
 * A row of chips scrolls sideways when its chips do not fit (the Sport page's, Emre 2026-12-20: "Buz hokeyi" was cut
 * and could not be reached; a series' seasons, 38 of them wrapping into a block: "Sezonları da scroll verebilirsin"):
 * by trackpad, by the mouse wheel turned into a sideways scroll, by dragging, by the keyboard, and by the arrow buttons
 * over its faded ends. The rules the hook follows, kept apart to be tested.
 */

/** Sub-pixel scroll positions (zoom, fractional widths) still count as resting at an end. */
const EDGE_SLACK_PX = 2
/** How far the pointer moves before a press on a chip becomes a drag of the row. */
export const DRAG_THRESHOLD_PX = 6
/** An arrow button moves the row by this share of what is visible, so a chip seen before stays in sight. */
const STEP_SHARE = 0.8
/** A wheel that counts in lines (deltaMode 1) moves this many px a line; pages (deltaMode 2) a visible width. */
const LINE_PX = 16

/** Whether the chips overflow the row, and whether it rests at its start or its end. */
export type ChipEdges = { overflowing: boolean; atStart: boolean; atEnd: boolean }

export const NO_OVERFLOW: ChipEdges = { overflowing: false, atStart: true, atEnd: true }

/** The row's edges from its scroll position and sizes. */
export function chipEdges(scrollLeft: number, clientWidth: number, scrollWidth: number): ChipEdges {
  const overflowing = scrollWidth - clientWidth > EDGE_SLACK_PX
  if (!overflowing) return NO_OVERFLOW
  return { overflowing, atStart: scrollLeft <= EDGE_SLACK_PX, atEnd: scrollLeft + clientWidth >= scrollWidth - EDGE_SLACK_PX }
}

/** A wheel event's delta in px, whatever unit it counts in. */
export function wheelPixels(delta: number, deltaMode: number, clientWidth: number): number {
  if (deltaMode === 1) return delta * LINE_PX
  if (deltaMode === 2) return delta * clientWidth
  return delta
}

/**
 * How far a wheel turn moves the row sideways, or null to leave it to the page: a sideways swipe scrolls the row by
 * itself, and a vertical turn scrolls it only while it can still go that way, so at either end the page scrolls on.
 */
export function wheelToRow(deltaX: number, deltaY: number, edges: ChipEdges): number | null {
  if (!edges.overflowing) return null
  if (Math.abs(deltaX) >= Math.abs(deltaY)) return null
  if (deltaY < 0 && edges.atStart) return null
  if (deltaY > 0 && edges.atEnd) return null
  return deltaY
}

/** Where an arrow button takes the row: most of a visible width back or on, never past either end. */
export function stepTarget(scrollLeft: number, clientWidth: number, scrollWidth: number, direction: -1 | 1): number {
  const max = Math.max(0, scrollWidth - clientWidth)
  return Math.min(max, Math.max(0, scrollLeft + direction * clientWidth * STEP_SHARE))
}

/** Which chip a key moves the focus to (arrows step, Home and End jump), or null for a key the row leaves alone. */
export function chipKeyTarget(key: string, index: number, count: number): number | null {
  if (count <= 0) return null
  if (key === 'ArrowRight') return Math.min(count - 1, index + 1)
  if (key === 'ArrowLeft') return Math.max(0, index - 1)
  if (key === 'Home') return 0
  if (key === 'End') return count - 1
  return null
}

/**
 * Where the row scrolls to bring the chosen chip into sight, clear of the faded ends ([inset] px each): the least move
 * that shows it whole, none when it already is, never past either end. A chip wider than the room left keeps its start.
 */
export function revealTarget(scrollLeft: number, clientWidth: number, scrollWidth: number, chipStart: number, chipEnd: number, inset: number): number {
  const max = Math.max(0, scrollWidth - clientWidth)
  const clamp = (left: number): number => Math.min(max, Math.max(0, left))
  if (chipStart < scrollLeft + inset) return clamp(chipStart - inset)
  if (chipEnd > scrollLeft + clientWidth - inset) return clamp(Math.min(chipStart - inset, chipEnd + inset - clientWidth))
  return scrollLeft
}
