/**
 * The rows of cards a film's page and a series' page share (Emre, 2026-12-23: "bunu bir standarta bağlasak"): the
 * plot beside the credits, then the cast beside four other titles, always on the same side and equally wide. Only a
 * card with nothing to stand beside it changes, and takes the whole row. Pure: a page and its skeleton draw one grid.
 */

export const GRID_COLUMNS = 12

export type RowCard = 'plot' | 'credits' | 'cast' | 'picks'

export interface GridCell {
  card: RowCard
  /** Columns of twelve. */
  span: number
}

export type GridRow = GridCell[]

const PLOT_SPAN = 8
const CAST_SPAN = 5

function pair(has: ReadonlySet<RowCard>, left: RowCard, leftSpan: number, right: RowCard): GridRow {
  if (has.has(left) && has.has(right)) return [{ card: left, span: leftSpan }, { card: right, span: GRID_COLUMNS - leftSpan }]
  return [left, right].filter((card) => has.has(card)).map((card) => ({ card, span: GRID_COLUMNS }))
}

/** The other titles are a card only beside a cast (lib/titlePicks.ts); without one they are a rail under the cards. */
export function cardRows(has: ReadonlySet<RowCard>): GridRow[] {
  return [pair(has, 'plot', PLOT_SPAN, 'credits'), has.has('cast') ? pair(has, 'cast', CAST_SPAN, 'picks') : []].filter((row) => row.length > 0)
}
