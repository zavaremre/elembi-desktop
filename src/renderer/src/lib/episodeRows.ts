/*
 * A season's episodes as a list, one row under another, as the phones have them (elembi-mobile
 * apps/native/src/components/series/EpisodeRow.tsx; Emre 2026-12-20: "scroll şeklinde değil de alt alta ... Mobildeki
 * gibi"): a 16:9 still on the left, the words beside it. Rows are all one height, worked out here from the layout's
 * unit (--u), so a season of a few hundred episodes can be drawn a window at a time (useWindowedList).
 */

/** The still's width on the 1920 board, and the least it shrinks to (a 1100 px window). */
const STILL_BOARD_PX = 320
const STILL_MIN_PX = 200
/** Room over and under the still inside the row, all of it one button. */
const PAD_BOARD_PX = 16
const PAD_MIN_PX = 10
/** Between two rows. */
const GAP_BOARD_PX = 8
const GAP_MIN_PX = 6

export type EpisodeRowSize = {
  stillWidth: number
  stillHeight: number
  /** Room over and under the still. */
  pad: number
  /** A row's own height. */
  height: number
  /** A row and the gap after it: what the windowed list steps by. */
  slot: number
}

/** A row's measures in px for the layout's unit (useViewportUnit: 0.6 to 0.75). */
export function episodeRowSize(unit: number): EpisodeRowSize {
  const stillWidth = Math.round(Math.max(STILL_MIN_PX, unit * STILL_BOARD_PX))
  const stillHeight = Math.round((stillWidth * 9) / 16)
  const pad = Math.round(Math.max(PAD_MIN_PX, unit * PAD_BOARD_PX))
  const height = stillHeight + pad * 2
  const gap = Math.round(Math.max(GAP_MIN_PX, unit * GAP_BOARD_PX))
  return { stillWidth, stillHeight, pad, height, slot: height + gap }
}
