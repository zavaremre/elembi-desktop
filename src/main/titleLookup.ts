import { knownBudget } from '../shared/budget'
import { nameVariants, parseTitle, sameTitle, type ParsedTitle } from '../shared/title'
import type { ArtworkRequest } from '../shared/types'
import { CATALOGUE_LANG, speaksCatalogueLanguage } from './catalogueTitles'

/** Asks TMDB for one path; rejects when it could not be asked, so a failure is never read as "no such title". */
export type AskTmdb = <T>(path: string, params?: Record<string, string>) => Promise<T>

/** The title TMDB knows a catalogue name as. */
export interface FoundTitle {
  tmdbId: number
  /** TMDB's own ids: the TV list's for a series. */
  genres: number[]
  year: number | null
  popularity: number
  poster: string | null
  /** The language it was made in ("tr"); empty when TMDB does not say. */
  originalLanguage: string
}

const YEAR_TOLERANCE = 1
/** How many search results are asked for the names they aired under, at most, for one title. */
const ALTERNATIVE_CHECKS = 3
/** The other language names are looked for in when the interface already speaks the catalogue's. */
const SECOND_LANG = 'en-US'

interface RawResult {
  id: number
  poster_path?: string | null
  title?: string
  name?: string
  original_title?: string
  original_name?: string
  original_language?: string
  release_date?: string
  first_air_date?: string
  genre_ids?: number[]
  popularity?: number
}

function yearOf(result: RawResult): number | null {
  const year = Number((result.release_date || result.first_air_date || '').slice(0, 4))
  return year || null
}

const mediaOf = (kind: ArtworkRequest['kind']): 'tv' | 'movie' => (kind === 'series' ? 'tv' : 'movie')

const isNearYear = (result: RawResult, expected: number | null): boolean => {
  const year = yearOf(result)
  return !expected || !year || Math.abs(year - expected) <= YEAR_TOLERANCE
}

const isNamed = (names: readonly (string | undefined)[], wanted: ParsedTitle): boolean =>
  names.some((name) => Boolean(name) && sameTitle(parseTitle(name ?? ''), wanted))

const toFound = (result: RawResult, poster = result.poster_path): FoundTitle => ({
  tmdbId: result.id,
  genres: result.genre_ids ?? [],
  year: yearOf(result),
  popularity: result.popularity ?? 0,
  poster: poster ?? null,
  originalLanguage: result.original_language ?? ''
})

/** The names a lookup tries, the whole one first (as elembi-mobile packages/core tmdb.ts, lookupNames). */
function namesToTry(name: string, year: number | null): ParsedTitle[] {
  /* A one-word side is tried alone only when the year is known: a single short name matches too much. */
  const variants = nameVariants(name)
    .map(parseTitle)
    .filter((variant) => year !== null || variant.tokens.length >= 2)
  const byTitle = new Map([parseTitle(name), ...variants].map((parsed) => [parsed.title, parsed]))
  return [...byTitle.values()].filter((parsed) => parsed.tokens.length > 0)
}

/**
 * Looks a catalogue name up on TMDB and answers only on a confident match, so a near miss never puts the wrong film's
 * artwork on a title or files it under the wrong genre. One request for most titles; a name that finds results without
 * matching any is asked again in the other language, then by the names those results aired under.
 */
export async function findTitle(
  { name, kind, year }: Pick<ArtworkRequest, 'name' | 'kind' | 'year'>,
  language: string,
  ask: AskTmdb
): Promise<FoundTitle | null> {
  const expected = year ?? parseTitle(name).year
  const media = mediaOf(kind)
  /* What was answered in the interface's language, whose poster is the one to show however the title was matched. */
  const seen = new Map<number, RawResult>()

  const search = async (wanted: ParsedTitle, lang: string): Promise<RawResult[]> => {
    const body = await ask<{ results?: RawResult[] }>(`/search/${media}`, {
      query: wanted.title,
      language: lang,
      include_adult: 'false'
    })
    return (body.results ?? []).filter((result) => isNearYear(result, expected))
  }
  const matchIn = (results: RawResult[], wanted: ParsedTitle): RawResult | null => {
    const named = results.filter((result) =>
      isNamed([result.title, result.name, result.original_title, result.original_name], wanted)
    )
    /* A match with a poster wins; one without still says which genres the title belongs to. */
    return named.find((result) => result.poster_path) ?? named[0] ?? null
  }

  const unmatched: ParsedTitle[] = []
  for (const wanted of namesToTry(name, expected)) {
    const results = await search(wanted, language)
    const match = matchIn(results, wanted)
    if (match) return toFound(match)
    for (const result of results) seen.set(result.id, result)
    /* TMDB searches the titles of every language and answers in one: where it found nothing, the other finds nothing. */
    if (results.length > 0) unmatched.push(wanted)
  }

  const otherLanguage = speaksCatalogueLanguage(language) ? SECOND_LANG : CATALOGUE_LANG
  for (const wanted of unmatched) {
    const match = matchIn(await search(wanted, otherLanguage), wanted)
    if (match) return toFound(match, seen.get(match.id)?.poster_path ?? match.poster_path)
  }

  /*
   * Panels name foreign titles as they aired here. TMDB finds them by those names but answers with the original one when
   * it has no title in the language; the names they aired under are in its alternative titles.
   */
  for (const result of [...seen.values()].slice(0, ALTERNATIVE_CHECKS)) {
    const other = await ask<{ titles?: { title: string }[]; results?: { title: string }[] }>(
      `/${media}/${result.id}/alternative_titles`
    )
    const names = (other.titles ?? other.results ?? []).map((entry) => entry.title)
    if (unmatched.some((wanted) => isNamed(names, wanted))) return toFound(result)
  }
  return null
}

/**
 * A title whose TMDB number is known, as TMDB gives it in [language], in one request. Its name is not searched again:
 * in the other language that can turn up a namesake, a little-known film called "Baba" for The Godfather.
 */
export async function titleByNumber(
  tmdbId: number,
  kind: ArtworkRequest['kind'],
  language: string,
  ask: AskTmdb
): Promise<FoundTitle> {
  const title = await ask<RawResult & { genres?: { id: number }[] }>(`/${mediaOf(kind)}/${tmdbId}`, { language })
  /* A title's own page names its genres where a search gives their numbers. */
  return { ...toFound(title), genres: (title.genres ?? []).map(({ id }) => id) }
}

/** A film's budget in dollars, 0 when TMDB has no figure to go by: only its own page carries one. */
export async function filmBudget(tmdbId: number, ask: AskTmdb): Promise<number> {
  const film = await ask<{ budget?: number }>(`/movie/${tmdbId}`)
  return knownBudget(film.budget) ?? 0
}
