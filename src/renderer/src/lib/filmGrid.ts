/**
 * Which cards a film's page has and how wide each is (board "Film 5 · Bento"): twelve columns, the backdrop over
 * eight of them with a side column beside it, then two rows of cards. A film rarely has everything the board draws
 * (one copy at the provider, no trailer, no other film of its series), and a card left out must not leave a hole, so
 * the rest of the cards take its place. Pure: the page and its skeleton draw the same grid.
 */

export type FilmCard = 'trailer' | 'versions' | 'plot' | 'credits' | 'series' | 'cast' | 'director'

export interface FilmCell {
  card: FilmCard
  /** Columns of twelve. */
  span: number
}

export interface FilmGrid {
  /** The cards beside the backdrop, top to bottom; none, and the backdrop takes the whole row. */
  side: FilmCard[]
  rows: FilmCell[][]
}

export const GRID_COLUMNS = 12

/** What fills the side column when it has only the trailer or only the versions, best first. */
const PARTNERS: readonly FilmCard[] = ['series', 'credits', 'plot']

function sideColumn(has: ReadonlySet<FilmCard>): FilmCard[] {
  if (has.has('trailer') && has.has('versions')) return ['trailer', 'versions']
  const partner = PARTNERS.find((card) => has.has(card))
  if (has.has('trailer')) return partner ? ['trailer', partner] : ['trailer']
  if (!has.has('versions')) return []
  /* A picture stands over the list, as the trailer does; words stand under it. */
  if (partner === 'series') return ['series', 'versions']
  return partner ? ['versions', partner] : ['versions']
}

/** The plot, the credits and the series' other film, as the side column left them. */
function wordsRow(cards: readonly FilmCard[]): FilmCell[] {
  if (cards.length === 3) return [{ card: 'plot', span: 5 }, { card: 'credits', span: 4 }, { card: 'series', span: 3 }]
  const [wide, narrow] = cards
  const narrowSpan = narrow === 'series' ? 3 : 4
  return [{ card: wide, span: GRID_COLUMNS - narrowSpan }, { card: narrow, span: narrowSpan }]
}

/** One of the three left on its own: it shares its row with the cast, else with the director's films. */
function sharedRow(card: FilmCard, has: ReadonlySet<FilmCard>): FilmCell[] {
  const partner: FilmCard | null = has.has('cast') ? 'cast' : has.has('director') ? 'director' : null
  if (!partner) return [{ card, span: GRID_COLUMNS }]
  if (card === 'plot') return [{ card, span: 5 }, { card: partner, span: 7 }]
  const span = card === 'series' ? 3 : 4
  return [{ card: partner, span: GRID_COLUMNS - span }, { card, span }]
}

function peopleRow(has: ReadonlySet<FilmCard>): FilmCell[] {
  if (!has.has('cast')) return []
  /* The director's films stand beside the cast only; without it they are a rail under the cards. */
  return has.has('director') ? [{ card: 'cast', span: 5 }, { card: 'director', span: 7 }] : [{ card: 'cast', span: GRID_COLUMNS }]
}

export function filmGrid(has: ReadonlySet<FilmCard>): FilmGrid {
  const side = sideColumn(has)
  const left = (['plot', 'credits', 'series'] as const).filter((card) => has.has(card) && !side.includes(card))
  const rows = left.length === 1 ? [sharedRow(left[0], has)] : [left.length > 1 ? wordsRow(left) : [], peopleRow(has)]
  return { side, rows: rows.filter((row) => row.length > 0) }
}

/** The plot's lines are 30 px high and about this long in the five columns it has beside the cast. */
const PLOT_LINE_CHARS = 58
const PLOT_LINES_PER_CAST_ROW = 2.3
const CAST_ROWS_MIN = 2
const CAST_ROWS_MAX = 4

/** How many rows of people stand about as high as a plot. */
export function castRowsBeside(plot: string): number {
  const lines = Math.ceil(plot.length / PLOT_LINE_CHARS)
  return Math.min(CAST_ROWS_MAX, Math.max(CAST_ROWS_MIN, Math.round(lines / PLOT_LINES_PER_CAST_ROW)))
}

/** Whether the grid drew a card: the director's films may be left to the rails under it. */
export const gridHas = ({ side, rows }: FilmGrid, card: FilmCard): boolean =>
  side.includes(card) || rows.some((row) => row.some((cell) => cell.card === card))
