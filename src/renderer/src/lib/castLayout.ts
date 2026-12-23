import { GRID_COLUMNS } from './cardGrid'

/** How many of the cast a title page's card shows, and in how many columns. */
export interface CastLayout {
  columns: number
  people: number
}

/** Beside the other titles: as many rows as stand about as high as a poster with its words. */
const ROWS_BESIDE = 5
const COLUMNS_BESIDE = 2
const ROWS_ALONE = 2
const COLUMNS_ALONE = 5

export function castLayout(span: number, cast: number): CastLayout {
  if (span === GRID_COLUMNS) {
    const people = Math.min(cast, COLUMNS_ALONE * ROWS_ALONE)
    return { columns: Math.min(COLUMNS_ALONE, people), people }
  }
  const people = Math.min(cast, COLUMNS_BESIDE * ROWS_BESIDE)
  /* A small cast stands in one column, as high as the card, rather than over a hole. */
  return { columns: people > ROWS_BESIDE ? COLUMNS_BESIDE : 1, people }
}
