import { candidateVariants, parseName } from './match'
import { entriesLanguage, MAX_TWINS, titleTwins, type TwinEntry } from '@shared/titleTwins'
import type { MediaKind, TmdbItem, VodItem } from '@shared/types'

/**
 * How far TMDB's year may be from the one in the provider's name (release dates differ by country), as on the
 * phones (core tmdb.ts YEAR_TOLERANCE). Further apart is another film of the same name: "(de) Die Silberstimme (2026)"
 * is not a 1988 TV film "Die Silberstimme".
 */
const YEAR_TOLERANCE = 1

function yearsApart(wanted: number | null, found: string | null | undefined): boolean {
  const year = found ? Number(found.slice(0, 4)) : NaN
  return wanted !== null && Number.isFinite(year) && Math.abs(year - wanted) > YEAR_TOLERANCE
}

/** What one name lookup came back with; `failed` is true when TMDB could not be asked at all. */
export interface TmdbLookup {
  item: TmdbItem | null
  failed: boolean
}

/**
 * Finds the TMDB entry for something in the provider catalogue, by title.
 *
 * The provider's names carry years, release tags and language markers, and
 * searching with them finds almost nothing: measured over a spread of the
 * catalogue, the raw name matched 1 of 14 films while the cleaned title matched
 * 10. Each name of a "Turkish Title - English Title" or "Turkish Title (English
 * Title)" entry is tried in turn, since either may be the one TMDB knows.
 *
 * Used for artwork and an overview, so an exact title match is required — a near
 * miss here would dress a page with the wrong film.
 */
export async function lookupTmdb(
  name: string,
  kind: MediaKind,
  asked = new Set<string>(),
  language?: string
): Promise<TmdbLookup> {
  const variants = candidateVariants(name)
  /* A text already searched (in this language) for another copy of the film had no match; asking again changes nothing. */
  const askedKey = (query: string): string => `${language ?? ''}|${query}`
  const queries = [...new Set(variants.map((variant) => variant.title).filter(Boolean))].filter(
    (query) => !asked.has(askedKey(query))
  )
  if (queries.length === 0) return { item: null, failed: false }

  const year = variants.find((variant) => variant.year)?.year ?? null
  let answered = false
  for (const query of queries) {
    asked.add(askedKey(query))
    const results = await window.elembi.tmdb.search(query, language).then(
      (found) => {
        answered = true
        return found
      },
      () => [] as TmdbItem[]
    )
    const sameKind = results.filter((item) => item.kind === kind && !yearsApart(year, item.year))
    /*
     * The original title counts as much as the interface-language one: a German copy named "Die Silberstimme - Voice
     * of the Silver" is the film TMDB calls "Gümüşün Sesi" in Turkish and "Voice of the Silver" originally.
     */
    const exact = sameKind.filter((item) =>
      [item.title, item.originalTitle].some(
        (name) => name && variants.some((variant) => parseName(name).title === variant.title)
      )
    )
    if (exact.length === 0) continue

    /* Several titles repeat across years; the year in the provider's name picks. */
    const pick = (year && exact.find((item) => item.year === String(year))) || exact[0]
    /* The search endpoint carries no logo or runtime, so the match is detailed. */
    const item = await window.elembi.tmdb.detail(pick.kind, pick.id).catch(() => pick)
    return { item, failed: false }
  }
  return { item: null, failed: !answered }
}

export async function matchTmdb(name: string, kind: MediaKind): Promise<TmdbItem | null> {
  return (await lookupTmdb(name, kind)).item
}

/**
 * The title's TMDB entry by its number, once the catalogue's lookup knows it (TitleGroups.tmdbIdOf): one request, and
 * the same title in either language, where a Turkish name is not found among TMDB's English ones. Null when the
 * number is not known or did not answer; the name is then looked up as before.
 */
export async function knownTmdb(kind: MediaKind, tmdbId: number | null): Promise<TmdbItem | null> {
  return tmdbId === null ? null : window.elembi.tmdb.detail(kind, tmdbId).catch(() => null)
}

/* The interface searches in Turkish or English already; a category in either needs no second search. */
const INTERFACE_LANGUAGES = ['tr', 'en']

/**
 * One copy's TMDB entry: by its names, then, when those miss and its category (or its own "(de)" mark) names
 * its titles in another language ("SPIELFILME DEUTSCH" → de-DE), by the same names searched in that language, whose
 * titles TMDB then answers with (elembi-mobile core tmdb.ts findMatch's titleLanguage). A German-only name such
 * as "Das Ruderboot meiner Tante" never matches TMDB's Turkish or English titles.
 */
async function lookupCopy(name: string, language: string | null, asked: Set<string>): Promise<TmdbLookup> {
  const first = await lookupTmdb(name, 'movie', asked)
  if (first.item || !language || INTERFACE_LANGUAGES.includes(language.slice(0, 2))) return first
  const local = await lookupTmdb(name, 'movie', asked, language)
  return { item: local.item, failed: first.failed || local.failed }
}

const twinEntry = (item: VodItem, coverUses: Map<string, number>): TwinEntry => ({
  name: item.name,
  cover: item.cover,
  group: item.group,
  coverUses: item.cover ? (coverUses.get(item.cover) ?? 0) : 0
})

/**
 * Other entries of the same film in the catalogue, under names that read differently: the provider lists a
 * film in several categories (a German one, a genre, a 4K one) and names the copies its own way, so TMDB may
 * know the film by one copy's name and not another's. The rules are elembi-mobile core's titleTwins (shared/
 * titleTwins.ts): the same title read alike with agreeing years, or the same cover few entries share. Copies
 * under the film's own name ask TMDB the same thing and are left out; adult entries never go to TMDB. Each twin
 * comes with the language its entries name it in. Read from the catalogue already loaded: no panel request.
 */
export function filmTwins(film: VodItem, pool: VodItem[], limit = MAX_TWINS): { item: VodItem; language: string | null }[] {
  const films = pool.filter((item) => item.kind === film.kind && !item.adult)
  const coverUses = new Map<string, number>()
  for (const item of films) if (item.cover) coverUses.set(item.cover, (coverUses.get(item.cover) ?? 0) + 1)
  const ownName = film.name.toLowerCase()
  const own = [film, ...films.filter((item) => item.id !== film.id && item.name.toLowerCase() === ownName)]
  const entries = films.filter((item) => item.name.toLowerCase() !== ownName)
  const names = titleTwins(
    own.map((item) => twinEntry(item, coverUses)),
    entries.map((item) => twinEntry(item, coverUses)),
    limit
  )
  return names.flatMap((name) => {
    const copies = entries.filter((item) => item.name === name)
    return copies.length > 0 ? [{ item: copies[0], language: entriesLanguage(copies) }] : []
  })
}

/**
 * The TMDB entry for a provider film, from its own names first (in its category's language too) and then from
 * the other copies of the same film in the catalogue. Throws when TMDB could not be asked at all, so the page
 * waits and asks again instead of saying TMDB does not know the film.
 */
export async function matchFilm(film: VodItem, pool: VodItem[]): Promise<TmdbItem | null> {
  const asked = new Set<string>()
  const ownName = film.name.toLowerCase()
  const own = [film, ...pool.filter((item) => item.id !== film.id && item.kind === film.kind && item.name.toLowerCase() === ownName)]
  const first = await lookupCopy(film.name, entriesLanguage(own), asked)
  if (first.item) return first.item
  let failed = first.failed
  /* One after another, never at once: each twin is a TMDB search or two, and the first match ends it. */
  for (const twin of filmTwins(film, pool)) {
    const found = await lookupCopy(twin.item.name, twin.language, asked)
    if (found.item) return found.item
    failed ||= found.failed
  }
  if (failed) throw new Error('TMDB could not be reached')
  return null
}
