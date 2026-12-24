import { LEADING_LANGUAGE_MARK, displayTitle, nameVariants, parseTitle, sameTitle } from './title'

/*
 * From elembi-mobile packages/core liveCategory.ts (groupCountry) and search.ts (normalizeForSearch), which the
 * desktop has no copy of: only what reading a category's language needs.
 */
/* "yu" is no country any more, but panels still file the former Yugoslavia's channels under it. */
const COUNTRIES = new Set(
  'tr de fr nl it es pt us uk gb ar pl ru ro gr bg al rs hr ba mk at ch be se no dk fi ie ca au in pk ir az ge ua cz sk hu il eg ma dz tn sa ae qa kw br mx kz uz af yu'.split(
    ' '
  )
)
/* Codes that are also everyday words in group names: a country only when set apart as a label. */
const WORD_LIKE = new Set(['in', 'it', 'no', 'be', 'at', 'al', 'ma'])
const LEADING_LABEL = /^\s*(?:[[(]\s*([a-z]{2})\s*[\])]|([a-z]{2})\s*[|:\-/]|([a-z]{2})(?=\s))/i
const TRAILING_LABEL = /[|:\-/]\s*([a-z]{2})\s*$/i

/** A country code as the groups' labels are compared, or null for a label that names none ("INT", "4K"). */
export function knownCountry(code: string): string | null {
  const country = code.toLowerCase()
  return COUNTRIES.has(country) ? country : null
}

/** The country a group is labelled with ("DE | KINO" → "de"), or null; a code inside the name is a word. */
export function groupCountry(groupName: string): string | null {
  const leading = LEADING_LABEL.exec(groupName)
  if (leading) {
    const [, bracketed, separated, bare] = leading
    const code = (bracketed ?? separated ?? bare ?? '').toLowerCase()
    if (COUNTRIES.has(code) && (bare === undefined || !WORD_LIKE.has(code))) return code
  }
  const trailing = TRAILING_LABEL.exec(groupName)?.[1]?.toLowerCase()
  return trailing && COUNTRIES.has(trailing) ? trailing : null
}

/** Folded as the phones fold a search: dotted and dotless i alike, no accents, no punctuation. */
export function normalizeForSearch(text: string): string {
  return text
    .replace(/[İIı]/g, 'i')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
}

/**
 * A provider files one film several times, once per category ("SPIELFILME DEUTSCH" next to its genre and "4K
 * UHD"), and often under a different name each time: "Glasmond (2022) DE" next to "Glasmond (2022)", "Das Ruderboot
 * meiner Tante (2022)" next to "Halamın Kayığı (2022)". When TMDB matches one of them and not another, the
 * page of the one it missed showed no artwork, plot or cast although the film was right there. These rules
 * find an entry's twins in the catalogue, so its page can borrow a twin's TMDB match while Play still plays
 * the entry that was opened. Ported from elembi-mobile packages/core titleTwins.ts; the Kotlin shared module (TitleTwins.kt) keeps the same rules.
 */

/** One catalogue entry as the twin rules read it. */
export type TwinEntry = {
  name: string
  cover: string | null
  group: string
  /** How many entries of this kind carry the same cover; 0 or 1 when it is the entry's own. */
  coverUses: number
}

/*
 * A cover shared by more entries is a provider's placeholder picture (the same image on dozens of
 * unrelated titles), not a sign of one film.
 */
export const MAX_TWIN_COVER_USES = 4

/** At most this many twins are asked of TMDB for one title: each is a search or two. */
export const MAX_TWINS = 3

/* TMDB's language for a country a category is labelled with ("DE | KINO", "[FR] Films"). */
const COUNTRY_LANGUAGES: Record<string, string> = {
  de: 'de-DE',
  at: 'de-DE',
  ch: 'de-DE',
  fr: 'fr-FR',
  be: 'fr-FR',
  es: 'es-ES',
  mx: 'es-MX',
  it: 'it-IT',
  nl: 'nl-NL',
  pl: 'pl-PL',
  pt: 'pt-PT',
  br: 'pt-BR',
  ru: 'ru-RU',
  ro: 'ro-RO',
  gr: 'el-GR',
  bg: 'bg-BG',
  hr: 'hr-HR',
  rs: 'sr-RS',
  cz: 'cs-CZ',
  hu: 'hu-HU',
  se: 'sv-SE',
  no: 'no-NO',
  dk: 'da-DK',
  fi: 'fi-FI',
  ar: 'ar-SA',
  en: 'en-US',
  sa: 'ar-SA',
  ae: 'ar-AE',
  eg: 'ar-EG',
  ua: 'uk-UA',
  tr: 'tr-TR',
  us: 'en-US',
  uk: 'en-GB',
  gb: 'en-GB'
}

/* A language named in a category's words ("SPIELFILME DEUTSCH", "Fransız Filmleri", "FILMS FRANÇAIS"). */
const LANGUAGE_WORDS: [string, string[]][] = [
  ['de-DE', ['deutsch', 'deutsche', 'german', 'almanca', 'alman']],
  ['fr-FR', ['francais', 'french', 'fransizca', 'fransiz']],
  ['es-ES', ['espanol', 'spanish', 'ispanyolca', 'ispanyol']],
  ['it-IT', ['italiano', 'italian', 'italyanca', 'italyan']],
  ['nl-NL', ['nederlands', 'dutch', 'hollandaca']],
  ['pl-PL', ['polski', 'polish', 'lehce']],
  ['ru-RU', ['russian', 'rusca']],
  ['ar-SA', ['arabic', 'arapca']]
]

/**
 * The language a provider's category names its titles in, as TMDB writes it ("de-DE"), or null when the
 * category says nothing of one. Read from a country label ("DE | KINO") or a language word ("SPIELFILME DEUTSCH").
 */
export function catalogueLanguage(group: string): string | null {
  const country = groupCountry(group)
  if (country && COUNTRY_LANGUAGES[country]) return COUNTRY_LANGUAGES[country]
  const words = new Set(
    normalizeForSearch(group)
      .split(/[^a-z0-9]+/)
      .filter(Boolean)
  )
  for (const [language, names] of LANGUAGE_WORDS) if (names.some((word) => words.has(word))) return language
  return null
}

/** The forms a name is matched under: the whole and each of its sides, parsed. */
function forms(name: string): ReturnType<typeof parseTitle>[] {
  return [name, ...nameVariants(name)].map(parseTitle).filter((parsed) => parsed.tokens.length > 0)
}

const yearOf = (name: string): number | null => parseTitle(name).year ?? displayTitle(name).year

/**
 * Two years that cannot both be the same film's. A name without a year is not proof of a different film, so
 * only two known years count against a twin.
 */
const yearsDiffer = (a: number | null, b: number | null): boolean => a !== null && b !== null && a !== b

/** True when two entries' names are one film's: a form of each reads the same and their years agree. */
function sameName(a: string, b: string): boolean {
  const yearA = yearOf(a)
  const yearB = yearOf(b)
  if (yearsDiffer(yearA, yearB)) return false
  const known = yearA !== null && yearB !== null
  const right = forms(b)
  return forms(a).some((left) =>
    right.some(
      // A one-word name ("Harbour", "Lantern") is too common to stand alone: it joins only with both years known.
      (other) => sameTitle(left, other) && (known || Math.min(left.tokens.length, other.tokens.length) >= 2)
    )
  )
}

/** True when two entries carry the same cover, one no placeholder is, and their years agree. */
function sameCover(a: TwinEntry, b: TwinEntry): boolean {
  if (!a.cover || a.cover !== b.cover) return false
  if (Math.max(a.coverUses, b.coverUses) > MAX_TWIN_COVER_USES) return false
  return !yearsDiffer(yearOf(a.name), yearOf(b.name))
}

/**
 * The names of other catalogue entries that are the same film as `own` (the entries under the title's own
 * name), most certain first: those whose name reads the same, then those sharing a cover. At most `limit`,
 * none of them one of the title's own names.
 */
export function titleTwins(
  own: readonly TwinEntry[],
  pool: readonly TwinEntry[],
  limit: number = MAX_TWINS
): string[] {
  const ownNames = new Set(own.map((entry) => entry.name.toLowerCase()))
  const byName: string[] = []
  const byCover: string[] = []
  for (const entry of pool) {
    const key = entry.name.toLowerCase()
    if (ownNames.has(key) || byName.includes(entry.name) || byCover.includes(entry.name)) continue
    if (own.some((mine) => sameName(mine.name, entry.name))) byName.push(entry.name)
    else if (own.some((mine) => sameCover(mine, entry))) byCover.push(entry.name)
  }
  return [...byName, ...byCover].slice(0, limit)
}

/** The language a name's own mark gives it ("(de) Tidewalker" → "de-DE"), or null. */
export function nameLanguage(name: string): string | null {
  const code = LEADING_LANGUAGE_MARK.exec(name)?.[1]?.toLowerCase()
  return code ? (COUNTRY_LANGUAGES[code] ?? null) : null
}

/**
 * The language a title's entries name it in, for findMatch's last try: the first category that says one,
 * else the first name's own mark.
 */
export function entriesLanguage(entries: readonly Pick<TwinEntry, 'group' | 'name'>[]): string | null {
  for (const entry of entries) {
    const language = catalogueLanguage(entry.group)
    if (language) return language
  }
  for (const entry of entries) {
    const language = nameLanguage(entry.name)
    if (language) return language
  }
  return null
}
