/** One row of the series page's panel, ready to draw. */
export interface EpisodeLineView {
  key: string
  number: number
  /** Null when neither TMDB nor the panel says more than the number. */
  name: string | null
  /** Kept out of the row as the board has it; it opens as the row's own tip. */
  plot: string
  /** Its picture's address; null when there is none, undefined while TMDB is asked. */
  still: string | null | undefined
  /** "49 dk", when TMDB knows it. */
  length: string | null
  /** 0 to 1. */
  share: number
  /** "28 dk kaldı", for an episode left half way. */
  timeLeft: string | null
  isWatched: boolean
  /** Null for an episode the provider does not have: the row is only read. */
  onPlay: (() => void) | null
}

/**
 * Whether a season's numbers get a column of their own. Many series' episodes have no names (most Turkish ones), and the
 * column would only say the number twice, "37  37. Bölüm".
 */
export function hasNumberColumn(lines: readonly Pick<EpisodeLineView, 'name'>[]): boolean {
  return lines.filter((line) => line.name !== null).length * 2 >= lines.length
}

/**
 * Whether a season's rows have a picture each. One whose episodes have none at all is a plain list rather than a column
 * of empty frames; while TMDB is asked the frames keep the pictures' place.
 */
export function hasStillColumn(lines: readonly Pick<EpisodeLineView, 'still'>[]): boolean {
  return lines.some((line) => line.still !== null)
}

/** What a row says, given what the number alone reads as ("26. Bölüm"). Without the column a name brings its number along. */
export function lineText({ number, name }: Pick<EpisodeLineView, 'number' | 'name'>, hasNumber: boolean, numbered: string): string {
  if (name === null) return numbered
  const saysNumber = name.match(/\d+/)?.[0] === String(number)
  return hasNumber || saysNumber ? name : `${numbered} · ${name}`
}
