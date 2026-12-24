import { movieGenreIds } from '../shared/genres'
import { parseTitle } from '../shared/title'
import type { ArtworkRequest, TitleFacts } from '../shared/types'
import type { FactsRow, FactsStore } from './factsStore'
import { isNoSuchThing } from './httperror'
import type { Asker, Priority } from './pacedPool'
import { findTitle, titleByNumber, type AskTmdb, type FoundTitle } from './titleLookup'

const DAY_MS = 24 * 3600_000
const HIT_TTL_MS = 30 * DAY_MS
/** Shorter: a title may be too new for TMDB. */
const MISS_TTL_MS = 7 * DAY_MS

export type LookupRequest = Pick<ArtworkRequest, 'name' | 'kind' | 'year'>

export interface TitleFactsService {
  /** Asks TMDB now and keeps the answer; rejects when it could not be asked, and then keeps nothing. */
  look: (request: LookupRequest, priority: Priority) => Promise<FactsRow>
  /** The poster of each entry in the interface's language, by the request's key. */
  posters: (requests: ArtworkRequest[]) => Promise<Record<string, string | null>>
  /** The poster and the TMDB movie genres of each entry, for Home's genre rows. */
  titleFacts: (requests: ArtworkRequest[]) => Promise<Record<string, TitleFacts>>
}

/**
 * What a title's facts are kept under: what is asked, not the provider's id for it. Copies of a film (4K, dubbed) then
 * share one answer, and one kept for a renamed entry or for another provider's list is never read as this title's.
 */
export function factsKey({ kind, name, year }: LookupRequest): string {
  const parsed = parseTitle(name)
  return `${kind}|${parsed.title}|${year ?? parsed.year ?? ''}`
}

/** Whether a key above is a film's: a film and a series may share a TMDB number. */
export const isFilmKey = (key: string): boolean => key.startsWith('vod|')

function toRow(found: FoundTitle | null, previous: FactsRow | undefined, lang: string, at: number): FactsRow {
  if (!found) return { tmdbId: null, genres: [], year: null, popularity: 0, posters: {}, at }
  const { tmdbId, genres, year, popularity, poster, originalLanguage } = found
  /* The other language's poster and the budget still hold while it is the same title. */
  const same = previous?.tmdbId === tmdbId ? previous : undefined
  const budget = same?.budget === undefined ? {} : { budget: same.budget }
  return { tmdbId, genres, year, popularity, posters: { ...same?.posters, [lang]: poster }, ...budget, originalLanguage, at }
}

/** A question TMDB will never take must not stop the filler at the same title for ever. */
function noneIfRefused(error: unknown): null {
  if (isNoSuchThing(error)) return null
  throw error
}

export function createTitleFacts({
  store,
  asker,
  ask,
  language,
  isEnabled,
  now = Date.now
}: {
  store: FactsStore
  /** A place in TMDB's queue for one title. */
  asker: (priority: Priority) => Asker
  ask: AskTmdb
  /** The interface's language as TMDB writes it ("tr-TR"). */
  language: () => string
  /** False without a TMDB key: what is kept still answers, nothing is asked. */
  isEnabled: () => boolean
  now?: () => number
}): TitleFactsService {
  const inFlight = new Map<string, { task: Promise<FactsRow>; place: Asker }>()

  /* A title once known stays the title it is, also when the interface changes its language. */
  const find = async (request: LookupRequest, known: number | null, tmdbLang: string, askHere: AskTmdb): Promise<FoundTitle | null> => {
    const kept = known === null ? null : await titleByNumber(known, request.kind, tmdbLang, askHere).catch(noneIfRefused)
    return kept ?? findTitle(request, tmdbLang, askHere).catch(noneIfRefused)
  }

  const look = (request: LookupRequest, priority: Priority): Promise<FactsRow> => {
    const tmdbLang = language()
    const lang = tmdbLang.slice(0, 2)
    const key = factsKey(request)
    const running = inFlight.get(`${key}@${lang}`)
    if (running) {
      running.place.raise(priority)
      return running.task
    }
    const place = asker(priority)
    const task = find(request, store.get(key)?.tmdbId ?? null, tmdbLang, (path, params) => place.run(() => ask(path, params)))
      .then((found) => {
        const row = toRow(found, store.get(key), lang, now())
        store.put(key, row)
        return row
      })
      .finally(() => inFlight.delete(`${key}@${lang}`))
    inFlight.set(`${key}@${lang}`, { task, place })
    return task
  }

  const isFresh = (row: FactsRow, lang: string): boolean => {
    const age = now() - row.at
    return row.tmdbId === null ? age < MISS_TTL_MS : age < HIT_TTL_MS && row.posters[lang] !== undefined
  }

  const answer = async (request: ArtworkRequest, priority: Priority): Promise<FactsRow | undefined> => {
    const kept = store.get(factsKey(request))
    if (!isEnabled() || (kept && isFresh(kept, language().slice(0, 2)))) return kept
    /* A failure (already logged by http.ts) leaves the provider's own cover and is not kept, so the next look asks again. */
    return look(request, priority).catch(() => kept)
  }

  const answerAll = async <T>(
    requests: ArtworkRequest[],
    priority: Priority,
    read: (row: FactsRow | undefined, request: ArtworkRequest) => T
  ): Promise<Record<string, T>> => {
    await store.load()
    const entries = await Promise.all(
      requests.map(async (request) => [request.key, read(await answer(request, priority), request)] as const)
    )
    return Object.fromEntries(entries)
  }

  const posterOf = (row: FactsRow | undefined): string | null => row?.posters[language().slice(0, 2)] ?? null

  return {
    look,
    posters: (requests) => answerAll(requests, 'screen', posterOf),
    titleFacts: (requests) =>
      answerAll(requests, 'rows', (row, { kind }) => ({
        poster: posterOf(row),
        /* Series carry TMDB's TV genres; Home's genre rows are the movie list, so a series is read as both halves. */
        genres: movieGenreIds(kind === 'vod' ? 'movie' : 'tv', row?.genres ?? [])
      }))
  }
}
