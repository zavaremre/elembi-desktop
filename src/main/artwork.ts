import { app } from 'electron'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { config } from './config'
import { getJson } from './http'
import { parseTitle, sameTitle } from '../shared/title'
import type { ArtworkRequest, TitleFacts } from '../shared/types'

const BASE = 'https://api.themoviedb.org/3'
const CONCURRENCY = 6
const HIT_TTL_MS = 30 * 24 * 3600_000
const MISS_TTL_MS = 7 * 24 * 3600_000
const YEAR_TOLERANCE = 1

interface CacheRow {
  poster: string | null
  /** TMDB movie genre ids. Absent on rows cached before genres were kept. */
  genres?: number[]
  at: number
}

/*
 * Series carry TMDB's TV genres, a few of which fold two movie genres into
 * one. Home's genre rows are the movie list, so a series is read as both
 * halves; the TV-only ones (news, talk, reality, soap) have no row to join.
 */
const TV_TO_MOVIE: Record<number, number[]> = {
  10759: [28, 12],
  10765: [878, 14],
  10768: [10752],
  10762: [10751]
}
const TV_ONLY = new Set([10763, 10764, 10766, 10767])

function movieGenres(kind: ArtworkRequest['kind'], ids: number[]): number[] {
  if (kind === 'vod') return ids
  const out = new Set<number>()
  for (const id of ids) {
    if (TV_ONLY.has(id)) continue
    for (const mapped of TV_TO_MOVIE[id] ?? [id]) out.add(mapped)
  }
  return [...out]
}

let cache: Record<string, CacheRow> | null = null
const file = (): string => join(app.getPath('userData'), 'artwork.json')

function read(): Record<string, CacheRow> {
  if (cache) return cache
  try {
    cache = existsSync(file()) ? (JSON.parse(readFileSync(file(), 'utf8')) as Record<string, CacheRow>) : {}
  } catch {
    cache = {}
  }
  return cache
}

function persist(): void {
  try {
    writeFileSync(file(), JSON.stringify(read()))
  } catch {
    /* a failed cache write must not break the listing */
  }
}

interface RawResult {
  poster_path?: string | null
  title?: string
  name?: string
  original_title?: string
  original_name?: string
  release_date?: string
  first_air_date?: string
  genre_ids?: number[]
}

/**
 * Looks the title up on TMDB and keeps what it found only on a confident
 * match, so a near miss never replaces the provider's own artwork with the
 * wrong film or files it under the wrong genre.
 */
async function lookup(request: ArtworkRequest): Promise<TitleFacts> {
  const { TMDB_TOKEN, TMDB_KEY, TMDB_LANG } = config()
  const wanted = parseTitle(request.name)
  if (wanted.tokens.length === 0) return { poster: null, genres: [] }

  const url = new URL(`${BASE}/search/${request.kind === 'series' ? 'tv' : 'movie'}`)
  url.searchParams.set('query', wanted.title)
  url.searchParams.set('language', TMDB_LANG)
  url.searchParams.set('include_adult', 'false')
  if (!TMDB_TOKEN && TMDB_KEY) url.searchParams.set('api_key', TMDB_KEY)

  const year = request.year ?? wanted.year
  const body = await getJson<{ results?: RawResult[] }>(url.toString(), {
    headers: TMDB_TOKEN ? { Authorization: `Bearer ${TMDB_TOKEN}`, accept: 'application/json' } : { accept: 'application/json' },
    ttl: 6 * 3600_000,
    timeout: 12_000
  }).catch(() => null)

  /* A match with a poster wins; one without still says which genres the
     title belongs to, which is all the genre rows need. */
  let bare: RawResult | null = null
  for (const result of body?.results ?? []) {
    const candidates = [result.title, result.name, result.original_title, result.original_name].filter(Boolean) as string[]
    if (!candidates.some((candidate) => sameTitle(parseTitle(candidate), wanted))) continue

    const date = result.release_date || result.first_air_date || ''
    const resultYear = date ? Number(date.slice(0, 4)) : null
    if (year && resultYear && Math.abs(resultYear - year) > YEAR_TOLERANCE) continue
    if (result.poster_path) {
      return { poster: result.poster_path, genres: movieGenres(request.kind, result.genre_ids ?? []) }
    }
    bare ??= result
  }
  return { poster: null, genres: bare ? movieGenres(request.kind, bare.genre_ids ?? []) : [] }
}

/**
 * Answers each request from the cache where it can and asks TMDB for the
 * rest. With needGenres, a row cached before genres were kept counts as
 * missing, so it is looked up once more and keeps them from then on.
 */
async function resolve(requests: ArtworkRequest[], needGenres: boolean): Promise<Record<string, TitleFacts>> {
  const store = read()
  /*
   * The language belongs in the key. TMDB returns the poster for the language
   * asked for, so the same title has different key art in Turkish and English —
   * cached under one key, switching the interface left the old posters on
   * screen. Keeping both means switching back costs nothing.
   */
  const lang = config().TMDB_LANG.slice(0, 2)
  const keyOf = (request: ArtworkRequest): string => `${request.key}@${lang}`
  const now = Date.now()
  const out: Record<string, TitleFacts> = {}
  const pending: ArtworkRequest[] = []

  for (const request of requests) {
    const row = store[keyOf(request)]
    const ttl = row?.poster ? HIT_TTL_MS : MISS_TTL_MS
    const fresh = row && now - row.at < ttl && (!needGenres || row.genres)
    if (fresh) out[request.key] = { poster: row.poster, genres: row.genres ?? [] }
    else pending.push(request)
  }

  let index = 0
  let changed = false
  await Promise.all(
    Array.from({ length: Math.min(CONCURRENCY, pending.length) }, async () => {
      while (index < pending.length) {
        const request = pending[index++]
        const facts = await lookup(request).catch((): TitleFacts => ({ poster: null, genres: [] }))
        store[keyOf(request)] = { ...facts, at: Date.now() }
        out[request.key] = facts
        changed = true
      }
    })
  )

  if (changed) persist()
  return out
}

/**
 * Poster paths for provider entries. The catalogue's own covers are uneven —
 * measured, some are 600x900 and others 320x240 thumbnails that look terrible in
 * a 2:3 frame — so a matched TMDB poster is preferred when one exists.
 */
export async function posters(requests: ArtworkRequest[]): Promise<Record<string, string | null>> {
  const facts = await resolve(requests, false)
  return Object.fromEntries(Object.entries(facts).map(([key, row]) => [key, row.poster]))
}

/** The poster and the TMDB movie genres of each entry, for Home's genre rows. */
export function titleFacts(requests: ArtworkRequest[]): Promise<Record<string, TitleFacts>> {
  return resolve(requests, true)
}
