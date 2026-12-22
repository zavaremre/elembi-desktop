/** A run of release years, both ends included. */
export interface YearBounds {
  from: number
  to: number
}

/** The years chosen. An open end (null) follows the catalogue's, which grows while titles are still looked up. */
export interface YearRange {
  from: number | null
  to: number | null
}

export type YearEnd = keyof YearRange

export const ALL_YEARS: YearRange = { from: null, to: null }

/** The first films were shot in 1888; an earlier "year" is a number a provider put in a name. */
const FIRST_FILM_YEAR = 1888

const clamp = (value: number, min: number, max: number): number => Math.min(Math.max(value, min), max)

/** Whether any title is left out by the range. */
export const isNarrowed = ({ from, to }: YearRange): boolean => from !== null || to !== null

/**
 * The year, or null for one no title can have ("(2099)" in a provider's name), which would stretch the slider over
 * decades with nothing in them. Next year's titles are listed ahead of their release.
 */
export function plausibleYear(year: number | null, thisYear: number): number | null {
  return year !== null && year >= FIRST_FILM_YEAR && year <= thisYear + 1 ? year : null
}

/** The oldest and the newest year among the titles; null when there are fewer than two, and nothing to narrow. */
export function yearBounds(years: Iterable<number | null>): YearBounds | null {
  let from = Infinity
  let to = -Infinity
  for (const year of years) {
    if (year === null) continue
    if (year < from) from = year
    if (year > to) to = year
  }
  return from < to ? { from, to } : null
}

/** Where the two handles stand. */
export function handleYears(range: YearRange, bounds: YearBounds): YearBounds {
  const from = clamp(range.from ?? bounds.from, bounds.from, bounds.to)
  return { from, to: clamp(range.to ?? bounds.to, from, bounds.to) }
}

/** The range with one handle moved: never past the other one, and open again at the catalogue's own end. */
export function moveYear(range: YearRange, end: YearEnd, year: number, bounds: YearBounds): YearRange {
  const { from, to } = handleYears(range, bounds)
  if (end === 'from') {
    const next = clamp(year, bounds.from, to)
    return { ...range, from: next === bounds.from ? null : next }
  }
  const next = clamp(year, from, bounds.to)
  return { ...range, to: next === bounds.to ? null : next }
}

/** Whether a title of this year is in the range. One of an unknown year is, until the range is narrowed. */
export function isInYears(year: number | null, range: YearRange): boolean {
  if (!isNarrowed(range)) return true
  if (year === null) return false
  return year >= (range.from ?? -Infinity) && year <= (range.to ?? Infinity)
}

/** "1994–2008", or the one year when both ends meet. */
export const yearRangeText = ({ from, to }: YearBounds): string => (from === to ? String(from) : `${from}–${to}`)
