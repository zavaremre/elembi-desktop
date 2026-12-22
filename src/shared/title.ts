/** Title normalisation shared by the provider matcher and the artwork lookup. */

const TAGS =
  /\b(4k|uhd|fhd|hd|sd|tr|dublaj|altyazı|altyazili|türkçe|turkce|multi|vip|x265|hevc|1080p?|720p?|2160p?|web-?dl|bluray|remux|imax|extended|uncut)\b/gi

const YEAR_RE = /(?:^|[([\s.\-_])((?:19|20)\d{2})(?:[)\]\s.\-_]|$)/g

/** Each number that could be a year, and whether it stands in brackets: only for a name that is nothing else. */
const YEAR_NUMBERS = /([([]\s*)?(?<!\d)((?:19|20)\d{2})(?!\d)/g
/** What is left of a name whose every word was a year or a tag. */
const NO_WORDS = /^(?:(?:19|20)\d{2})?$/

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

/**
 * A name of nothing but years and tags: its first number outside brackets is the title, and the last of the others the
 * year it came out. "1917 (2019)" is the film 1917 of 2019; "1917" alone says no year; "(2010)" names nothing.
 */
function parseNumberTitle(raw: string): ParsedTitle | null {
  const numbers = [...raw.matchAll(YEAR_NUMBERS)].map(([, bracket, number]) => ({ number, isBare: bracket === undefined }))
  const titled = numbers.find(({ isBare }) => isBare)
  if (!titled) return null
  const year = numbers.filter((entry) => entry !== titled).at(-1)
  return { tokens: [titled.number], title: titled.number, year: year ? Number(year.number) : null }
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

  /* Taking the years out of a name that is a year left nothing to look up or compare it by. */
  const numbered = NO_WORDS.test(title) ? parseNumberTitle(raw) : null
  return numbered ?? { tokens: title ? title.split(' ') : [], title, year }
}

/**
 * True for a side of a longer name that is only a year or tags: in "Night Train - 2019" the 2019 is the year, not a
 * second name to look up.
 */
export const isOnlyYear = (parsed: ParsedTitle): boolean => NO_WORDS.test(parsed.title)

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

/**
 * A dash with a space on either side separates a panel's two names ("Neighbours -Yakın Komşular"); "Spider-Man"
 * keeps its own.
 */
const NAME_SEPARATOR = /\s+[-–|]\s*|\s*[-–|]\s+/
/** A second name in brackets after the first: "The Greylist ( Gri Liste )". A year in brackets is not one. */
const BRACKETED_NAME = /^(.*?)\s*\(\s*([^()]*?[^\d\s()][^()]*?)\s*\)\s*$/
/**
 * A language mark before a name, "(de) Tidewalker" or "[TR] Film": two letters of a language a provider marks its
 * copies with. "(500) Days of Summer" keeps its number.
 */
export const LEADING_LANGUAGE_MARK = /^\s*[([]\s*(tr|en|de|fr|es|it|ru|ar|nl|pl|pt)\s*[)\]]\s*/i
/** What follows the year in a panel name is tags and numbering ("(2010) [Tr-En] 1 --13"). */
const FROM_YEAR = /[([]\s*(?:19|20)\d{2}\s*[)\]].*$/

/**
 * Ported from elembi-mobile packages/core title.ts (nameVariants), so every app reads a panel's names alike.
 *
 * The names inside a bilingual panel entry such as "013-Yolculuk - Wayfarer (2010) [Tr-En] 1 --13" or
 * "Gümüşün Sesi (Voice of the Silver) (2026)": each side on its own, cut before the year. A single name
 * followed by a language mark after its year ("Glasmond (2022) DE", "Nightwell (2022) TR-EN-DE-PL", a German
 * category's way) is that name alone: the mark read as part of the title and TMDB never matched it. A name
 * with a mark before it ("(de) Tidewalker (2018)") gives the name without it, and its own sides. Empty when the
 * entry carries one name and nothing to cut.
 */
export function nameVariants(raw: string): string[] {
  const marked = LEADING_LANGUAGE_MARK.exec(raw)
  if (marked) {
    const rest = raw.slice(marked[0].length)
    const names = [rest.replace(FROM_YEAR, '').trim(), ...nameVariants(rest)]
    return [...new Set(names)].filter((name) => parseTitle(name).tokens.length > 0)
  }
  const names = raw.replace(FROM_YEAR, '').trim()
  const bracketed = BRACKETED_NAME.exec(names)
  const sides = bracketed ? [bracketed[1] ?? '', bracketed[2] ?? ''] : names.split(NAME_SEPARATOR)
  if (sides.length < 2) {
    const cut = parseTitle(names)
    return cut.tokens.length > 0 && cut.title !== parseTitle(raw).title ? [names] : []
  }
  return sides.map((side) => side.trim()).filter((side) => !isOnlyYear(parseTitle(side)))
}

/*
 * A year the provider puts at the end of a name, as "(2021)", "[2021]" or "- 2021". A bare trailing number is
 * left alone: "Blade Runner 2049" and "1917" are titles, not years.
 */
const TRAILING_YEAR = /\s*(?:\(\s*((?:19|20)\d{2})\s*\)|\[\s*((?:19|20)\d{2})\s*\]|[-–—|]\s*((?:19|20)\d{2}))\s*$/

const YEAR_TOKEN = /^(?:19|20)\d{2}$/

/*
 * Words of a release name ("Movie.Name.2019.1080p.WEB-DL.x264-YIFY"). Everything from the first of them on is
 * release detail, never part of the title. "Web" and "Cam" alone are left out: "Charlotte's Web".
 */
const RELEASE_TAG =
  /^(?:\d{3,4}[pi]|[48]k|web-?dl|web-?rip|webrip|blu-?ray|br-?rip|bd-?rip|hd-?rip|dvd-?rip|dvd-?scr|hdtv|hd-?cam|x26[45]|h26[45]|hevc|avc|xvid|divx|aac\d*|ac3|e-?ac3|dts|ddp?\d*|atmos|10-?bit|8-?bit|hdr\d*|remux|yify|yts|rarbg|s\d{1,2}(?:e\d{1,3})?)$/i

/*
 * Words a provider adds after a name (quality, dub, subtitles). Only taken off its end, as a "TR" or "HD" in
 * the middle may be the title's own.
 */
const TRAILING_TAG =
  /^(?:4k|uhd|fhd|hd|sd|tr|en|dual|multi|vip|dublaj|altyaz[ıi]l[ıi]|altyaz[ıi]|t[üu]rk[çc]e|extended|uncut|imax|(?:tr|en|de|fr|es|it|ru|ar)(?:-(?:tr|en|de|fr|es|it|ru|ar))+)$/i

/* Separators left at either end once a tag or a year is taken off. A dot is not one: "S.W.A.T." keeps its own. */
const EDGE_SEPARATORS = /^[\s\-–—|,:;/]+|[\s\-–—|,:;/]+$/g

function isReleaseTag(word: string): boolean {
  const bare = word.replace(/^[([{]+|[)\]},]+$/g, '')
  return RELEASE_TAG.test(bare) || bare.split('-').some((part) => part !== bare && RELEASE_TAG.test(part))
}

/*
 * A name written with dots for spaces ("A.day.at.the.pool.2019"): more dots between letters than spaces.
 * Runs of single letters stay one word with their dots ("S.W.A.T."), so an acronym is not spelled apart.
 */
function undot(name: string): string {
  const joins = name.match(/[\p{L}\p{N}]\.(?=[\p{L}\p{N}])/gu)?.length ?? 0
  const spaces = name.match(/\s/g)?.length ?? 0
  if (joins < 2 || joins <= spaces) return name
  const words: string[] = []
  let acronym: string[] = []
  const flush = () => {
    if (acronym.length > 1) words.push(`${acronym.join('.')}.`)
    else words.push(...acronym)
    acronym = []
  }
  for (const word of name.split('.')) {
    if (/^\p{L}$/u.test(word)) {
      acronym.push(word)
      continue
    }
    flush()
    if (word) words.push(word)
  }
  flush()
  return words.join(' ')
}

/** A bracket holding only a year or release tags ("[TR]", "(1080p WEB-DL)"), and that year if any. */
const BRACKET = /[([]\s*([^()[\]]*?)\s*[)\]]/g

/**
 * Ported from elembi-mobile packages/core title.ts (displayTitle), so every app shows the same name.
 *
 * A provider's or a release's name made readable, and the year it carried: dots and underscores read as
 * spaces, separators collapsed, release detail (1080p, WEB-DL, x264, YIFY, [TR]) dropped and a year in it
 * ("(2019)", or the one before the release detail) taken aside. For display only; search keeps the raw name.
 */
export function displayTitle(raw: string): { title: string; year: number | null } {
  let year: number | null = null
  let name = undot(raw.replace(/_+/g, ' ').trim())

  name = name.replace(BRACKET, (whole, inner: string) => {
    if (YEAR_TOKEN.test(inner)) {
      year = Number(inner)
      return ' '
    }
    const words = inner.split(/[\s,]+/).filter(Boolean)
    return words.length > 0 && words.every((word) => isReleaseTag(word) || TRAILING_TAG.test(word)) ? ' ' : whole
  })

  let words = name.split(/\s+/).filter(Boolean)
  const cut = words.findIndex((word, index) => index > 0 && isReleaseTag(word))
  if (cut > 0) {
    words = words.slice(0, cut)
    const last = words.at(-1) ?? ''
    if (words.length > 1 && YEAR_TOKEN.test(last)) {
      year ??= Number(last)
      words = words.slice(0, -1)
    }
  }
  while (words.length > 1 && TRAILING_TAG.test((words.at(-1) ?? '').replace(EDGE_SEPARATORS, ''))) words = words.slice(0, -1)

  const joined = words
    .join(' ')
    .replace(/\s*([-–—|])(?:\s*[-–—|])+\s*/g, ' $1 ')
    .replace(/\s+/g, ' ')
    .replace(EDGE_SEPARATORS, '')
  const match = TRAILING_YEAR.exec(joined)
  const title = match ? joined.slice(0, match.index).replace(EDGE_SEPARATORS, '') : joined
  if (match && title) return { title, year: year ?? Number(match[1] ?? match[2] ?? match[3]) }
  if (!joined) return { title: raw.trim(), year: null }
  return { title: joined, year }
}

/**
 * Ported from elembi-mobile packages/core title.ts (cleanReleaseName).
 *
 * A release name with every piece of release detail taken out wherever it stands, for an episode's name
 * ("Show.S01E01.Pilot.1080p.WEB-DL" reads "Show Pilot"): an episode's own words often follow its SxxEyy
 * marker, which displayTitle would cut along with the tags. Episode markers go too (the caption above says
 * the number). Trailing quality and dub tags and separators left at the ends are dropped.
 */
export function cleanReleaseName(raw: string): string {
  const name = undot(raw.replace(/_+/g, ' ').trim()).replace(BRACKET, (whole, inner: string) => {
    const words = inner.split(/[\s,]+/).filter(Boolean)
    return words.length > 0 && words.every((word) => isReleaseTag(word) || TRAILING_TAG.test(word)) ? ' ' : whole
  })
  let words = name.split(/\s+/).filter((word) => word && !isReleaseTag(word))
  while (words.length > 1 && TRAILING_TAG.test((words.at(-1) ?? '').replace(EDGE_SEPARATORS, ''))) {
    words = words.slice(0, -1)
  }
  return words
    .join(' ')
    .replace(/\s*([-–—|])(?:\s*[-–—|])+\s*/g, ' $1 ')
    .replace(/\s+/g, ' ')
    .replace(EDGE_SEPARATORS, '')
}

/**
 * A provider's name as it is shown (displayTitle): without the year it often carries ("Sprite Fright (2021)"
 * shows as "Sprite Fright"), and that year for a meta line. A name that is only a year is kept as it is.
 */
export function splitTitleYear(name: string): { title: string; year: number | null } {
  return displayTitle(name)
}

/** A provider's name without its trailing year, for display (splitTitleYear). */
export function titleWithoutYear(name: string): string {
  return splitTitleYear(name).title
}
