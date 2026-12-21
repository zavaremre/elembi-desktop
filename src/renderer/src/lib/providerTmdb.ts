import { candidateVariants, parseName } from './match'
import { titleKeys } from '@shared/title'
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
export async function lookupTmdb(name: string, kind: MediaKind, asked = new Set<string>()): Promise<TmdbLookup> {
  const variants = candidateVariants(name)
  /* A text already searched for another copy of the film had no match; asking again changes nothing. */
  const queries = [...new Set(variants.map((variant) => variant.title).filter(Boolean))].filter((query) => !asked.has(query))
  if (queries.length === 0) return { item: null, failed: false }

  const year = variants.find((variant) => variant.year)?.year ?? null
  let answered = false
  for (const query of queries) {
    asked.add(query)
    const results = await window.elembi.tmdb.search(query).then(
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

/** At most this many other names of the same film are asked about, so a page costs a few TMDB searches. */
export const MAX_TWINS = 3

/**
 * Other entries of the same film in the catalogue, under names that read differently: the provider lists a
 * film in several categories (a German one, a genre, a 4K one) and names the copies its own way, so TMDB may
 * know the film by one copy's name and not another's. Same kind, the same title key in one of their names and
 * the same year when both carry one; a key of one word also needs both years, as a single short name matches
 * too much without it. Adult entries never go to TMDB, so they are never offered.
 */
export function filmTwins(film: VodItem, pool: VodItem[], limit = MAX_TWINS): VodItem[] {
  const own = candidateVariants(film.name)
  const ownYear = own.find((variant) => variant.year)?.year ?? null
  const ownKeys = new Map<string, number>()
  for (const variant of own) for (const key of titleKeys(variant)) ownKeys.set(key, variant.tokens.length)
  const seenNames = new Set([parseName(film.name).title])

  const twins: VodItem[] = []
  for (const other of pool) {
    if (twins.length >= limit) break
    if (other.id === film.id || other.kind !== film.kind || other.adult) continue
    const whole = parseName(other.name).title
    /* The same name asks TMDB the same thing and gets the same answer. */
    if (seenNames.has(whole)) continue
    const variants = candidateVariants(other.name)
    const year = variants.find((variant) => variant.year)?.year ?? null
    if (ownYear !== null && year !== null && ownYear !== year) continue
    const shared = variants.some((variant) =>
      titleKeys(variant).some((key) => {
        const words = ownKeys.get(key)
        if (words === undefined) return false
        return words > 1 || (ownYear !== null && year !== null)
      })
    )
    if (!shared) continue
    seenNames.add(whole)
    twins.push(other)
  }
  return twins
}

/**
 * The TMDB entry for a provider film, from its own name first and then from the other copies of the same film
 * in the catalogue. Throws when TMDB could not be asked at all, so the page waits and asks again instead of
 * saying TMDB does not know the film.
 */
export async function matchFilm(film: VodItem, pool: VodItem[]): Promise<TmdbItem | null> {
  const asked = new Set<string>()
  const first = await lookupTmdb(film.name, 'movie', asked)
  if (first.item) return first.item
  let failed = first.failed
  for (const twin of filmTwins(film, pool)) {
    const found = await lookupTmdb(twin.name, 'movie', asked)
    if (found.item) return found.item
    failed ||= found.failed
  }
  if (failed) throw new Error('TMDB could not be reached')
  return null
}
