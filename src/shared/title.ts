/** Title normalisation shared by the provider matcher and the artwork lookup. */

const TAGS =
  /\b(4k|uhd|fhd|hd|sd|tr|dublaj|altyazı|altyazili|türkçe|turkce|multi|vip|x265|hevc|1080p?|720p?|2160p?|web-?dl|bluray|remux|imax|extended|uncut)\b/gi

const YEAR_RE = /(?:^|[([\s.\-_])((?:19|20)\d{2})(?:[)\]\s.\-_]|$)/g

/** This panel prefixes many entries with a catalogue number, e.g. "069-". */
const CATALOGUE_PREFIX = /^\s*\d{1,4}\s*[-.]\s*/

/*
 * "Chapter 3", "Bölüm 3", "Kapitel 4" are the same sequel wearing three
 * languages, and a catalogue carries whichever its source used — the provider
 * had "John Wick: Bölüm 3 - Parabellum" while TMDB returned "Chapter 3", so the
 * film went unmatched. The word is dropped only when a number follows it, which
 * leaves a title that merely contains the word alone. Turkish episode numbering
 * reads "3. Bölüm", with the number first, and is untouched for the same reason.
 */
const SEQUEL_WORD = /\b(chapter|bolum|kapitel|part|teil|parte|capitulo|episodio)\s+(\d{1,2})\b/g

/** Trailing words that do not change which title an entry is. */
const HARMLESS_SUFFIX = /^(the movie|film|filmi|serisi|collection|koleksiyon|part|bolum|izle)$/i

export interface ParsedTitle {
  tokens: string[]
  title: string
  year: number | null
}

function fold(value: string): string {
  return value
    .toLocaleLowerCase('tr')
    .replace(/[ıİ]/g, 'i')
    .replace(/[şŞ]/g, 's')
    .replace(/[ğĞ]/g, 'g')
    .replace(/[üÜ]/g, 'u')
    .replace(/[öÖ]/g, 'o')
    .replace(/[çÇ]/g, 'c')
    .replace(/[àáâãä]/g, 'a')
    .replace(/[èéêë]/g, 'e')
    .replace(/[ìíîï]/g, 'i')
    .replace(/[òóôõ]/g, 'o')
    .replace(/[ùúû]/g, 'u')
    /* Any accent the table above does not name (ñ, å, ā and the like) goes the same way. */
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
}

/** Normalises a name while keeping the year, which is what separates remakes. */
export function parseTitle(raw: string): ParsedTitle {
  let year: number | null = null
  YEAR_RE.lastIndex = 0
  let match: RegExpExecArray | null
  while ((match = YEAR_RE.exec(raw))) year = Number(match[1])

  const title = fold(raw.replace(CATALOGUE_PREFIX, ''))
    .replace(YEAR_RE, ' ')
    .replace(TAGS, ' ')
    /*
     * Letters of every script are kept, not only a-z. Stripping the rest made
     * TMDB's "லத்தி Charge" read as plain "charge", so Blender's Charge took
     * the Tamil film's poster in English.
     */
    .replace(/[^\p{L}\p{N} ]+/gu, ' ')
      .replace(SEQUEL_WORD, ' $2 ')
    .replace(/\s+/g, ' ')
    .trim()

  return { tokens: title ? title.split(' ') : [], title, year }
}

/** Every key a name should be findable under: exact, order-insensitive, suffix-trimmed. */
export function titleKeys(parsed: ParsedTitle): string[] {
  if (parsed.tokens.length === 0) return []
  const keys = [parsed.tokens.join(' '), [...parsed.tokens].sort().join(' ')]

  let end = parsed.tokens.length
  while (end > 1 && HARMLESS_SUFFIX.test(parsed.tokens[end - 1])) end -= 1
  if (end !== parsed.tokens.length) keys.push(parsed.tokens.slice(0, end).join(' '))

  return [...new Set(keys)]
}

/** True when two names describe the same title, ignoring ordering and filler. */
export function sameTitle(a: ParsedTitle, b: ParsedTitle): boolean {
  if (a.tokens.length === 0 || b.tokens.length === 0) return false
  const left = titleKeys(a)
  const right = new Set(titleKeys(b))
  return left.some((key) => right.has(key))
}

/*
 * A year the provider puts at the end of a name, as "(2021)", "[2021]" or "- 2021". A bare trailing number is
 * left alone: "Blade Runner 2049" and "1917" are titles, not years. Ported from elembi-mobile packages/core
 * title.ts (splitTitleYear), so every app shows the same name.
 */
const TRAILING_YEAR = /\s*(?:\(\s*((?:19|20)\d{2})\s*\)|\[\s*((?:19|20)\d{2})\s*\]|[-–—|]\s*((?:19|20)\d{2}))\s*$/

/**
 * A provider's name as it is shown, without the year it often carries at the end ("Sprite Fright (2021)"
 * shows as "Sprite Fright"), and that year for a meta line. A name that is only a year is kept as it is.
 */
export function splitTitleYear(name: string): { title: string; year: number | null } {
  const match = TRAILING_YEAR.exec(name)
  const title = match ? name.slice(0, match.index).trim() : ''
  if (!match || !title) return { title: name.trim(), year: null }
  return { title, year: Number(match[1] ?? match[2] ?? match[3]) }
}

/** A provider's name without its trailing year, for display (splitTitleYear). */
export function titleWithoutYear(name: string): string {
  return splitTitleYear(name).title
}
