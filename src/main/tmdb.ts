import { config } from './config'
import { getJson } from './http'
import type {
  CastMember,
  DiscoverFilters,
  DiscoverResult,
  FranchiseQuery,
  Genre,
  TitleHit,
  Keyword,
  PersonDetail,
  PersonHit,
  MediaKind,
  SearchResult,
  SeasonDetail,
  TmdbDetail,
  TmdbItem,
  TrendingPerson,
  WatchOptions,
  WatchProvider
} from '../shared/types'
import { CATALOGUE_LANG, catalogueTitleOf, speaksCatalogueLanguage, withCatalogueTitles } from './catalogueTitles'
import { t, uiLang } from './i18n'
import { overviewFallback, type RawTranslation } from './overview'
import { titleGallery } from './titleGallery'
import { artworkLanguages, chooseLogo, type RawArtwork } from './titleLogo'
import { tmdbPool } from './tmdbPool'

const BASE = 'https://api.themoviedb.org/3'
export const IMG = 'https://image.tmdb.org/t/p'

function headers(): Record<string, string> {
  const { TMDB_TOKEN } = config()
  return TMDB_TOKEN
    ? { Authorization: `Bearer ${TMDB_TOKEN}`, accept: 'application/json' }
    : { accept: 'application/json' }
}

function url(path: string, params: Record<string, string | number | undefined> = {}): string {
  const { TMDB_LANG, TMDB_REGION, TMDB_TOKEN, TMDB_KEY } = config()
  const u = new URL(BASE + path)
  u.searchParams.set('language', TMDB_LANG)
  u.searchParams.set('region', TMDB_REGION)
  for (const [k, v] of Object.entries(params)) if (v !== undefined) u.searchParams.set(k, String(v))
  if (!TMDB_TOKEN && TMDB_KEY) u.searchParams.set('api_key', TMDB_KEY)
  return u.toString()
}

async function call<T>(path: string, params?: Record<string, string | number | undefined>, ttl = 30 * 60_000): Promise<T> {
  return getJson<T>(url(path, params), { headers: headers(), ttl })
}

/**
 * What a title's page asks for: in the shared queue ahead of Home's rows and the filler. Asked on top of them, the
 * sum went over what TMDB takes just after a start and it refused the page's lists: the director's row was missing.
 */
function callForTitle<T>(path: string, params: Record<string, string | number | undefined>, ttl: number): Promise<T> {
  return tmdbPool.asker('title').run(() => call<T>(path, params, ttl))
}

/**
 * One question of the catalogue's lookups (titleLookup.ts), whose answer they keep themselves. Without a region: with
 * one, TMDB gives the year a film opened there instead of its own, and the match by year fails.
 */
export function askTmdb<T>(path: string, params?: Record<string, string>): Promise<T> {
  const address = new URL(url(path, params))
  address.searchParams.delete('region')
  return getJson<T>(address.toString(), { headers: headers(), ttl: 0, timeout: 12_000 })
}

/**
 * The same answer in the panel's language, read only for its titles (catalogueTitles.ts): null when TMDB is
 * asked in Turkish already, so a Turkish interface sends nothing more. When it fails the row matches by the
 * interface language's names alone, as before, which is no reason to fail the page.
 */
async function inCatalogueLanguage<T>(path: string, params: Record<string, string | number | undefined>, ttl: number): Promise<T | null> {
  if (speaksCatalogueLanguage(config().TMDB_LANG)) return null
  return callForTitle<T>(path, { ...params, language: CATALOGUE_LANG }, ttl).catch(() => null)
}

/* ── genre lookup ─────────────────────────────── */
/* With its language: kept without it, the names stayed in the old one after the interface language was changed. */
let genreCache: { lang: string; map: Map<string, string>; list: Genre[] } | null = null

async function genres(): Promise<{ map: Map<string, string>; list: Genre[] }> {
  const lang = config().TMDB_LANG
  if (genreCache?.lang === lang) return genreCache
  const [m, t] = await Promise.all([
    call<{ genres: { id: number; name: string }[] }>('/genre/movie/list', {}, 24 * 3600_000),
    call<{ genres: { id: number; name: string }[] }>('/genre/tv/list', {}, 24 * 3600_000)
  ])
  const map = new Map<string, string>()
  const list: Genre[] = []
  for (const g of m.genres) { map.set(`movie:${g.id}`, g.name); list.push({ id: g.id, name: g.name, kind: 'movie' }) }
  for (const g of t.genres) { map.set(`tv:${g.id}`, g.name); list.push({ id: g.id, name: g.name, kind: 'tv' }) }
  genreCache = { lang, map, list }
  return genreCache
}

/* ── mapping ──────────────────────────────────── */
/** Two rows of thumbnails under the portrait; more would push the credits off the first screen. */
const PERSON_PHOTOS = 10
/** People a search answers with: the "Oyuncu" view lists them all, the title view offers the first few. */
const PEOPLE_HITS_MAX = 12

interface RawPersonDetail {
  id: number
  name?: string
  biography?: string
  birthday?: string | null
  deathday?: string | null
  place_of_birth?: string | null
  profile_path?: string | null
  combined_credits?: { cast?: (RawItem & { popularity?: number })[] }
  images?: { profiles?: { file_path: string }[] }
}
interface RawPerson {
  id: number
  media_type?: string
  name?: string
  profile_path?: string | null
  known_for_department?: string
  popularity?: number
  known_for?: { title?: string; name?: string }[]
}

interface RawItem {
  id: number
  media_type?: string
  title?: string
  name?: string
  overview?: string
  poster_path?: string | null
  backdrop_path?: string | null
  original_title?: string
  original_name?: string
  release_date?: string
  first_air_date?: string
  vote_average?: number
  genre_ids?: number[]
}

function toItem(r: RawItem, kindHint: MediaKind, gmap: Map<string, string>): TmdbItem {
  const kind = (r.media_type === 'tv' || r.media_type === 'movie' ? r.media_type : kindHint) as MediaKind
  const date = r.release_date || r.first_air_date || ''
  return {
    id: r.id,
    kind,
    title: r.title || r.name || '—',
    originalTitle: r.original_title || r.original_name || undefined,
    overview: r.overview || '',
    poster: r.poster_path ?? null,
    backdrop: r.backdrop_path ?? null,
    year: date ? date.slice(0, 4) : null,
    releaseDate: date || null,
    rating: Math.round((r.vote_average ?? 0) * 10) / 10,
    genres: (r.genre_ids ?? []).map((id) => gmap.get(`${kind}:${id}`)).filter(Boolean).slice(0, 3) as string[],
    genreIds: r.genre_ids ?? []
  }
}

/**
 * A poster only when it is in a language we asked for; TMDB's own default otherwise.
 * include_image_language only decides what TMDB sends — it returns them in its
 * own order, so asking for Turkish first and then taking the first one handed
 * English art to a Turkish interface. The choosing has to happen here.
 */
function pickPoster(posters: RawArtwork[] | undefined): string | null {
  for (const language of artworkLanguages(config().TMDB_LANG)) {
    const hit = posters?.find((item) => item.iso_639_1 === language)
    if (hit) return hit.file_path
  }
  return null
}

/** A page is not kept waiting for its logo's second request longer than this; the next best logo is in hand. */
const LOGO_TIMEOUT_MS = 4_000

/** The logo of a title's answer (titleLogo.ts), with one more request where its original language is wanted and missing. */
function logoOf(kind: MediaKind, item: TmdbItem, raw: { original_language?: string; images?: RawImages }, ttl: number): Promise<string | null> {
  const askOriginal = async (language: string): Promise<RawArtwork[]> => {
    const address = url(`/${kind}/${item.id}/images`, { include_image_language: language })
    const images = await tmdbPool
      .asker('title')
      .run(() => getJson<RawImages>(address, { headers: headers(), ttl, timeout: LOGO_TIMEOUT_MS }))
    return images.logos ?? []
  }
  return chooseLogo(
    {
      title: item.title,
      originalTitle: item.originalTitle ?? '',
      originalLanguage: raw.original_language ?? '',
      logos: raw.images?.logos ?? []
    },
    config().TMDB_LANG,
    askOriginal
  )
}

interface RawImages {
  logos?: RawArtwork[]
  posters?: RawArtwork[]
  backdrops?: RawArtwork[]
}

interface RawWatchProvider {
  provider_id: number
  provider_name: string
  logo_path?: string | null
}

function toWatchProviders(list: RawWatchProvider[] | undefined): WatchProvider[] {
  return (list ?? []).map((p) => ({ id: p.provider_id, name: p.provider_name, logo: p.logo_path ?? null }))
}

interface RawVideo {
  key: string
  site: string
  type: string
  iso_639_1?: string
}

interface RawFull extends RawItem {
  translations?: { translations?: RawTranslation[] }
  belongs_to_collection?: { id: number; name: string } | null
  tagline?: string
  status?: string
  runtime?: number
  episode_run_time?: number[]
  number_of_seasons?: number
  number_of_episodes?: number
  last_air_date?: string | null
  budget?: number
  revenue?: number
  original_language?: string
  vote_count?: number
  homepage?: string
  genres?: { id: number; name: string }[]
  production_countries?: { iso_3166_1?: string; name: string }[]
  production_companies?: { id: number; name: string }[]
  spoken_languages?: { iso_639_1: string; name?: string; english_name?: string }[]
  networks?: { id: number; name: string }[]
  created_by?: { id: number; name: string }[]
  seasons?: { season_number: number; name: string; episode_count: number; air_date: string | null; poster_path: string | null; overview: string }[]
  images?: RawImages
  credits?: {
    cast?: { id: number; name: string; character?: string; profile_path?: string | null }[]
    crew?: { id: number; name: string; job?: string; profile_path?: string | null }[]
  }
  /** Series only: everyone who was ever in it, the one with the most episodes first. */
  aggregate_credits?: {
    cast?: { id: number; name: string; roles?: { character?: string }[]; profile_path?: string | null }[]
  }
  keywords?: { keywords?: Keyword[]; results?: Keyword[] }
  alternative_titles?: { titles?: { title: string; iso_3166_1?: string }[]; results?: { title: string; iso_3166_1?: string }[] }
  videos?: { results?: RawVideo[] }
  similar?: { results?: RawItem[] }
  recommendations?: { results?: RawItem[] }
  external_ids?: { imdb_id?: string | null }
  'watch/providers'?: {
    results?: Record<
      string,
      {
        link?: string
        flatrate?: RawWatchProvider[]
        rent?: RawWatchProvider[]
        buy?: RawWatchProvider[]
        free?: RawWatchProvider[]
        ads?: RawWatchProvider[]
      }
    >
  }
  release_dates?: { results?: { iso_3166_1: string; release_dates: { certification: string }[] }[] }
  content_ratings?: { results?: { iso_3166_1: string; rating: string }[] }
}

/** How many of the cast the page itself is given. */
const CAST_MAX = 18
/** How many of the cast the details sheet lists. */
const FULL_CAST_MAX = 60
/**
 * TMDB's similar and recommended titles kept from the page's answer: its whole first page, since the related rows
 * keep only what the provider has and rank them again (lib/related/similarRank.ts). Nothing more is asked for.
 */
const RELATED_CANDIDATES = 20
/** Pages of a studio's, universe's or network's titles read for its row: TMDB's forty best known at most. */
const FRANCHISE_PAGES = 2
/** Ids a franchise query may carry: a studio's few companies or a channel's few networks, never a list. */
const FRANCHISE_IDS_MAX = 8
/** The crew a page's credit line names, the director first (a series has creators instead). */
const DIRECTOR_JOBS = ['Director', 'Creator', 'Screenplay', 'Writer']
/** The crew the details sheet names, in the order the phones' facts list them (TitleFacts.tsx). */
const CREW_JOBS = ['Creator', 'Director', 'Screenplay', 'Writer', 'Novel', 'Story', 'Producer', 'Original Music Composer', 'Director of Photography']

/**
 * A title's cast as the page lists it. TMDB's `credits` of a series name only the regulars of its last season, eight for
 * Breaking Bad and without Gus Fring; the sum over its seasons has them all.
 */
function castOf(r: RawFull): CastMember[] {
  const everyone = (r.aggregate_credits?.cast ?? []).map((member) => ({ ...member, character: member.roles?.find((role) => role.character)?.character }))
  return (everyone.length ? everyone : (r.credits?.cast ?? [])).slice(0, FULL_CAST_MAX).map((member) => ({
    id: member.id,
    name: member.name,
    character: member.character ?? '',
    profile: member.profile_path ?? null
  }))
}

/** A production country in the interface's language: TMDB names countries in English whatever the language asked. */
function countryName(country: { iso_3166_1?: string; name: string }): string {
  try {
    const name = country.iso_3166_1 ? new Intl.DisplayNames([uiLang()], { type: 'region' }).of(country.iso_3166_1) : null
    if (name && name !== country.iso_3166_1) return name
  } catch {
    /* An unknown code keeps TMDB's name. */
  }
  return country.name
}

/** A spoken language in the interface's language where Intl knows it, else TMDB's own name for it. */
function languageName(language: { iso_639_1: string; name?: string; english_name?: string }): string {
  try {
    const name = new Intl.DisplayNames([uiLang()], { type: 'language' }).of(language.iso_639_1)
    if (name && name !== language.iso_639_1) return name.charAt(0).toLocaleUpperCase(uiLang()) + name.slice(1)
  } catch {
    /* An unknown code falls back to TMDB's names below. */
  }
  return language.english_name || language.name || ''
}

async function list(path: string, kind: MediaKind, params?: Record<string, string | number>): Promise<TmdbItem[]> {
  const [{ map }, res] = await Promise.all([genres(), call<{ results: RawItem[] }>(path, params)])
  return (res.results ?? []).filter((r) => r.poster_path || r.backdrop_path).map((r) => toItem(r, kind, map))
}

interface PagedResponse {
  results: RawItem[]
  page: number
  total_pages: number
  total_results: number
}

async function listPaged(
  path: string,
  kind: MediaKind,
  params: Record<string, string | number | undefined>
): Promise<{ items: TmdbItem[]; page: number; totalPages: number; totalResults: number }> {
  const [{ map }, res] = await Promise.all([genres(), call<PagedResponse>(path, params, 10 * 60_000)])
  return {
    items: (res.results ?? []).filter((r) => r.poster_path || r.backdrop_path).map((r) => toItem(r, kind, map)),
    page: res.page ?? 1,
    totalPages: Math.min(res.total_pages ?? 1, 500),
    totalResults: res.total_results ?? 0
  }
}

/** Applied to text-search results, which TMDB returns unfiltered. */
function applyLocalFilters(items: TmdbItem[], f: DiscoverFilters): TmdbItem[] {
  const filtered = items.filter((item) => {
    const year = item.year ? Number(item.year) : null
    if (f.yearFrom && (!year || year < f.yearFrom)) return false
    if (f.yearTo && (!year || year > f.yearTo)) return false
    if (f.minRating && item.rating < f.minRating) return false
    return true
  })

  const sorted = [...filtered]
  if (f.sort === 'vote_average.desc') sorted.sort((a, b) => b.rating - a.rating)
  else if (f.sort === 'primary_release_date.desc') sorted.sort((a, b) => Number(b.year ?? 0) - Number(a.year ?? 0))
  else if (f.sort === 'title.asc') sorted.sort((a, b) => a.title.localeCompare(b.title, 'tr'))
  return sorted
}

/*
 * Posters, logos and videos exist per language on TMDB. The interface language
 * goes first so an English interface gets English key art, with the other
 * language and the language-neutral ones behind it rather than nothing: a title
 * with only a Turkish logo should still show one. Videos need it most: asked in
 * Turkish alone, TMDB leaves the English trailer out, and most foreign films
 * have no other.
 */
function mediaLanguages(): string {
  return [...artworkLanguages(config().TMDB_LANG), 'null'].join(',')
}

/** The YouTube trailer a page plays: in the interface's language, else in any other, else a teaser. */
function pickTrailer(videos: readonly RawVideo[] | undefined, language: string): string | null {
  const youtube = (videos ?? []).filter((video) => video.site === 'YouTube')
  const trailers = youtube.filter((video) => video.type === 'Trailer')
  const video =
    trailers.find((trailer) => trailer.iso_639_1 === language) ?? trailers[0] ?? youtube.find((other) => other.type === 'Teaser')
  return video?.key ?? null
}

/* ── public API ───────────────────────────────── */
/** A page of one kind's results, for the discover page's films-and-series view. */
type DiscoverOne = (f: DiscoverFilters & { kind: MediaKind }) => Promise<DiscoverResult>

/**
 * Films and series together: the same page of each, taken in turn so neither
 * buries the other. Genres shared by both kinds share an id on TMDB, so a
 * chosen genre goes to whichever side has it, and a side that has none of the
 * chosen genres sits the page out rather than ignoring the filter.
 */
async function discoverBoth(f: DiscoverFilters, one: DiscoverOne): Promise<DiscoverResult> {
  const { list } = await genres()
  const kinds: MediaKind[] = ['movie', 'tv']
  const sides = await Promise.all(
    kinds.map((kind) => {
      const own = new Set(list.filter((genre) => genre.kind === kind).map((genre) => genre.id))
      const genreIds = f.genreIds.filter((id) => own.has(id))
      if (f.genreIds.length > 0 && genreIds.length === 0) return null
      return one({ ...f, kind, genreIds })
    })
  )
  const results = sides.filter((side): side is DiscoverResult => side !== null)
  const longest = Math.max(0, ...results.map((side) => side.items.length))
  const items: TmdbItem[] = []
  for (let i = 0; i < longest; i++) {
    for (const side of results) if (side.items[i]) items.push(side.items[i])
  }
  return {
    items: f.sort === 'title.asc' ? items.sort((a, b) => a.title.localeCompare(b.title, 'tr')) : items,
    page: f.page,
    totalPages: Math.max(1, ...results.map((side) => side.totalPages)),
    totalResults: results.reduce((sum, side) => sum + side.totalResults, 0),
    filteredLocally: results.some((side) => side.filteredLocally)
  }
}

export const tmdb = {
  /** This week's trending films, then series, as the TV's search chart reads them (one page of each). */
  async trending(): Promise<TmdbItem[]> {
    const [films, series] = await Promise.all([list('/trending/movie/week', 'movie'), list('/trending/tv/week', 'tv')])
    return [...films, ...series]
  },
  async popularMovies(page = 1): Promise<TmdbItem[]> {
    return list('/movie/popular', 'movie', { page })
  },
  async popularTv(page = 1): Promise<TmdbItem[]> {
    return list('/tv/popular', 'tv', { page })
  },
  async topRated(kind: MediaKind): Promise<TmdbItem[]> {
    return list(`/${kind}/top_rated`, kind)
  },
  async nowPlaying(): Promise<TmdbItem[]> {
    return list('/movie/now_playing', 'movie')
  },
  async airingToday(): Promise<TmdbItem[]> {
    return list('/tv/airing_today', 'tv')
  },
  async byGenre(kind: MediaKind, genreId: number): Promise<TmdbItem[]> {
    return list(`/discover/${kind}`, kind, { with_genres: genreId, sort_by: 'popularity.desc' })
  },
  async genres(): Promise<Genre[]> {
    return (await genres()).list
  },
  /**
   * The services available in the configured region, for labelling the
   * provider's own categories. Amazon's resold channels and JustWatch's own
   * entry are dropped: they are not platforms the catalogue is grouped by.
   */
  /**
   * The films in a series, oldest first.
   *
   * Release order rather than TMDB's own: a viewer looking at the second film
   * wants to see where it sits, and the list is short enough that sorting it
   * properly costs nothing. The page orders them again the same way
   * (lib/related/collectionRow.ts orderCollection), so a cached answer from an
   * older build cannot put them out of order.
   */
  async collection(id: number): Promise<TmdbItem[]> {
    type Parts = { parts?: RawItem[] }
    const ttl = 12 * 3600_000
    const [{ map }, res, turkish] = await Promise.all([
      genres(),
      callForTitle<Parts>(`/collection/${id}`, {}, ttl),
      inCatalogueLanguage<Parts>(`/collection/${id}`, {}, ttl)
    ])
    const parts = (res.parts ?? [])
      .filter((part) => part.poster_path)
      .map((part) => toItem(part, 'movie', map))
      /* An unreleased part has no date yet and goes last. */
      .sort((a, b) => (a.releaseDate || '9999').localeCompare(b.releaseDate || '9999'))
    return withCatalogueTitles(parts, turkish?.parts, 'movie')
  },

  /**
   * A studio's, a universe's or a channel's titles, best known first (vote count, so a studio's shorts and
   * films not out yet stay behind its features), for a title page's studio or network row. Two pages at most,
   * the second only when there is one; in another language than Turkish each is read in Turkish too, for the
   * names the panel uses. Kept half a day: the page filters them to what the provider has.
   */
  async franchise(kind: MediaKind, query: FranchiseQuery): Promise<TmdbItem[]> {
    type Page = { results?: RawItem[]; total_pages?: number }
    const ttl = 12 * 3600_000
    const ids = (query.by === 'keyword' ? [query.id] : query.ids).filter((id) => Number.isInteger(id) && id > 0)
    if ((kind !== 'movie' && kind !== 'tv') || ids.length === 0 || ids.length > FRANCHISE_IDS_MAX) return []
    const field = query.by === 'keyword' ? 'with_keywords' : query.by === 'companies' ? 'with_companies' : 'with_networks'
    /* "|" is TMDB's "any of": a studio filed under several company records (Marvel Studios, Marvel Entertainment). */
    const params = { sort_by: 'vote_count.desc', include_adult: 'false', [field]: ids.join('|') }
    const read = (page: number): Promise<[Page, Page | null]> =>
      Promise.all([
        callForTitle<Page>(`/discover/${kind}`, { ...params, page }, ttl),
        inCatalogueLanguage<Page>(`/discover/${kind}`, { ...params, page }, ttl)
      ])
    const [{ map }, first] = await Promise.all([genres(), read(1)])
    const pages = [first]
    if ((first[0].total_pages ?? 1) > 1 && FRANCHISE_PAGES > 1) pages.push(await read(2).catch(() => [{}, null] as [Page, null]))
    const seen = new Set<number>()
    const items = pages
      .flatMap(([page]) => page.results ?? [])
      .filter((row) => row.poster_path && !seen.has(row.id) && seen.add(row.id))
      .map((row) => toItem(row, kind, map))
    return withCatalogueTitles(
      items,
      pages.flatMap(([, turkish]) => turkish?.results ?? []),
      kind
    )
  },

  /**
   * The series someone created, best known first, for a series page's "Yaratıcının diğer dizileri": one request a
   * creator (two in another language than Turkish), kept half a day, as directorFilms is for a film's director.
   */
  async creatorSeries(personId: number): Promise<TmdbItem[]> {
    type Credits = { crew?: (RawItem & { job?: string; popularity?: number })[] }
    if (!Number.isInteger(personId) || personId <= 0) return []
    const ttl = 12 * 3600_000
    const [{ map }, res, turkish] = await Promise.all([
      genres(),
      callForTitle<Credits>(`/person/${personId}/tv_credits`, {}, ttl),
      inCatalogueLanguage<Credits>(`/person/${personId}/tv_credits`, {}, ttl)
    ])
    const seen = new Set<number>()
    const series = (res.crew ?? [])
      .filter((row) => row.job === 'Creator' && row.poster_path && !seen.has(row.id) && seen.add(row.id))
      .sort((a, b) => (b.popularity ?? 0) - (a.popularity ?? 0))
      .map((row) => toItem(row, 'tv', map))
    return withCatalogueTitles(series, turkish?.crew, 'tv')
  },

  /**
   * The films someone directed, best known first, for a film page's "Yönetmenin diğer filmleri". One
   * request a director (two in another language than Turkish, for the names the panel uses), kept half a
   * day: the page filters them to what the provider has.
   */
  async directorFilms(personId: number): Promise<TmdbItem[]> {
    type Credits = { crew?: (RawItem & { job?: string; popularity?: number })[] }
    const ttl = 12 * 3600_000
    /* In another language the list is read in Turkish too: "Interstellar" is "Yıldızlararası" at the panel. */
    const [{ map }, res, turkish] = await Promise.all([
      genres(),
      callForTitle<Credits>(`/person/${personId}/movie_credits`, {}, ttl),
      inCatalogueLanguage<Credits>(`/person/${personId}/movie_credits`, {}, ttl)
    ])
    const seen = new Set<number>()
    const films = (res.crew ?? [])
      .filter((row) => row.job === 'Director' && row.poster_path && !seen.has(row.id) && seen.add(row.id))
      .sort((a, b) => (b.popularity ?? 0) - (a.popularity ?? 0))
      .map((row) => toItem(row, 'movie', map))
    return withCatalogueTitles(films, turkish?.crew, 'movie')
  },

  /**
   * The faces behind this week's trending titles, most-billed first.
   *
   * Only the leading few of each cast are counted: a film lists a hundred
   * people and the hundredth is not why anyone would recognise it.
   */
  async trendingPeople(): Promise<TrendingPerson[]> {
    const { map } = await genres()
    const [movies, shows] = await Promise.all([
      call<{ results?: RawItem[] }>('/trending/movie/week', {}, 6 * 3600_000).catch(() => ({ results: [] })),
      call<{ results?: RawItem[] }>('/trending/tv/week', {}, 6 * 3600_000).catch(() => ({ results: [] }))
    ])

    const titles = [
      ...(movies.results ?? []).slice(0, 8).map((r) => ({ kind: 'movie' as MediaKind, raw: r })),
      ...(shows.results ?? []).slice(0, 6).map((r) => ({ kind: 'tv' as MediaKind, raw: r }))
    ].filter((entry) => entry.raw.poster_path)

    const people = new Map<number, TrendingPerson & { score: number }>()
    await Promise.all(
      titles.map(async ({ kind, raw }) => {
        const credits = await call<{ cast?: { id: number; name: string; profile_path?: string }[] }>(
          `/${kind}/${raw.id}/credits`,
          {},
          6 * 3600_000
        ).catch(() => ({ cast: [] }))
        const item = toItem(raw, kind, map)
        /* Billing order is the cast's own ranking; the top of it is the draw. */
        for (const [order, member] of (credits.cast ?? []).slice(0, 6).entries()) {
          if (!member.profile_path) continue
          const found = people.get(member.id)
          if (found) {
            found.score += 6 - order
            if (!found.titles.some((x) => x.id === item.id)) found.titles.push(item)
            continue
          }
          people.set(member.id, {
            id: member.id,
            name: member.name,
            profile: member.profile_path,
            titles: [item],
            score: 6 - order
          })
        }
      })
    )

    return [...people.values()]
      .sort((a, b) => b.score - a.score || b.titles.length - a.titles.length)
      .slice(0, 20)
      .map(({ score: _score, ...person }) => person)
  },

  async watchProviders(): Promise<WatchProvider[]> {
    const res = await call<{
      results?: { provider_id?: number; provider_name?: string; logo_path?: string; display_priority?: number }[]
    }>(
      '/watch/providers/tv',
      { watch_region: config().TMDB_REGION },
      12 * 3600_000
    )
    return (res.results ?? [])
      .filter((row) => row.provider_name && row.logo_path)
      .filter((row) => !/ channel$| channel |justwatch/i.test(row.provider_name ?? ''))
      .sort((a, b) => (a.display_priority ?? 999) - (b.display_priority ?? 999))
      .map((row) => ({
        id: row.provider_id ?? 0,
        name: row.provider_name as string,
        logo: `${IMG}/w154${row.logo_path}`
      }))
  },
  /**
   * `language` ("de-DE") searches in another language than the interface's, for a provider film listed only
   * under its German name in a German category (renderer lib/providerTmdb.ts): TMDB then answers with its
   * German titles, which are what that name matches.
   */
  async search(q: string, language?: string): Promise<TmdbItem[]> {
    if (!q.trim()) return []
    const lang = typeof language === 'string' && /^[a-z]{2}-[A-Z]{2}$/.test(language) ? language : undefined
    const [{ map }, res] = await Promise.all([
      genres(),
      call<{ results: RawItem[] }>('/search/multi', { query: q, include_adult: 'false', language: lang }, 5 * 60_000)
    ])
    return (res.results ?? [])
      .filter((r) => (r.media_type === 'movie' || r.media_type === 'tv') && (r.poster_path || r.backdrop_path))
      .map((r) => toItem(r, 'movie', map))
  },
  /**
   * Every name TMDB knows a searched title by, to find it in the provider's
   * catalogue. Panels name titles in Turkish whatever the interface language,
   * so the search runs in the interface language (the same request as search()
   * above, answered from its cache) and in Turkish, and the two are joined by id:
   * "room" then reaches the panel's "Oda".
   */
  async searchTitles(q: string): Promise<TitleHit[]> {
    if (!q.trim()) return []
    const languages = [...new Set([config().TMDB_LANG, CATALOGUE_LANG])]
    const answers = await Promise.all(
      languages.map((language) =>
        call<{ results: RawItem[] }>('/search/multi', { query: q, include_adult: 'false', language }, 5 * 60_000)
          .then((res) => res.results ?? [])
          /* One language failing still leaves the other's names. */
          .catch(() => [] as RawItem[])
      )
    )
    const byId = new Map<string, TitleHit>()
    for (const raw of answers.flat()) {
      if (raw.media_type !== 'movie' && raw.media_type !== 'tv') continue
      const key = `${raw.media_type}:${raw.id}`
      const date = raw.release_date || raw.first_air_date || ''
      const hit = byId.get(key) ?? { id: raw.id, kind: raw.media_type, year: date ? Number(date.slice(0, 4)) : null, titles: [] }
      for (const title of [raw.title, raw.name, raw.original_title, raw.original_name]) {
        if (title && !hit.titles.includes(title)) hit.titles.push(title)
      }
      byId.set(key, hit)
    }
    return [...byId.values()]
  },
  /**
   * People matching the same text. /search/multi already carries them and the
   * response is cached under its URL, so asking for both costs one request —
   * the titles call above has usually just made it.
   */
  async searchPeople(q: string): Promise<PersonHit[]> {
    if (!q.trim()) return []
    const res = await call<{ results: RawPerson[] }>('/search/multi', { query: q, include_adult: 'false' }, 5 * 60_000)
    return (res.results ?? [])
      /*
       * A photo and some credits, which is what separates the person meant from
       * the namesakes: "Ryan Reynolds" returns four, and the three with neither
       * are a short film and two empty records.
       */
      .filter((r) => r.media_type === 'person' && r.name && r.profile_path && (r.known_for ?? []).length > 0)
      .sort((a, b) => (b.popularity ?? 0) - (a.popularity ?? 0))
      .slice(0, PEOPLE_HITS_MAX)
      .map((r) => ({
        id: r.id,
        name: r.name as string,
        profile: r.profile_path ? `${IMG}/w185${r.profile_path}` : null,
        known: (r.known_for ?? [])
          .map((k) => k.title || k.name)
          .filter((t): t is string => Boolean(t))
          .slice(0, 3)
          .join(' · ')
      }))
  },
  /** Hero needs only logo, runtime and seasons; the heavy detail call is separate. */
  async detail(kind: MediaKind, id: number): Promise<TmdbItem> {
    const { map } = await genres()
    const ttl = 6 * 3600_000
    const r = await call<
      RawItem & {
        runtime?: number
        number_of_seasons?: number
        genres?: { id: number; name: string }[]
        images?: RawImages
        original_language?: string
        translations?: { translations?: RawTranslation[] }
      }
    >(`/${kind}/${id}`, { append_to_response: 'images,translations', include_image_language: mediaLanguages() }, ttl)

    const item = toItem(r, kind, map)
    return {
      ...item,
      overview: overviewFallback(item.overview, r.translations?.translations, r.original_language),
      poster: pickPoster(r.images?.posters) ?? item.poster,
      genres: (r.genres ?? []).map((g) => g.name).slice(0, 3),
      runtime: r.runtime ?? null,
      seasons: r.number_of_seasons ?? null,
      logo: await logoOf(kind, item, r, ttl)
    }
  },

  /**
   * One request pulls credits, keywords, videos, alternative titles and the related rails; in another
   * language than Turkish a second reads the related rails' Turkish names, which the panel lists them by.
   */
  async full(kind: MediaKind, id: number): Promise<TmdbDetail> {
    type Related = Pick<RawFull, 'similar' | 'recommendations'>
    const ttl = 3 * 3600_000
    const [{ map }, r, turkish] = await Promise.all([
      genres(),
      callForTitle<RawFull>(
        `/${kind}/${id}`,
        {
          append_to_response:
            `${kind === 'tv' ? 'aggregate_credits,' : ''}credits,keywords,videos,images,alternative_titles,similar,recommendations,external_ids,release_dates,content_ratings,watch/providers,translations`,
          include_image_language: mediaLanguages(),
          include_video_language: mediaLanguages()
        },
        ttl
      ),
      /* The similar and recommended rows in Turkish, for the names the panel uses (none asked in Turkish). */
      inCatalogueLanguage<Related>(`/${kind}/${id}`, { append_to_response: 'similar,recommendations' }, ttl)
    ])

    const base = toItem(r, kind, map)
    const ownPoster = pickPoster(r.images?.posters) ?? base.poster
    const fullCast = castOf(r)
    const keywordList = r.keywords?.keywords ?? r.keywords?.results ?? []
    const altRaw = r.alternative_titles?.titles ?? r.alternative_titles?.results ?? []
    const alternativeTitles = [
      r.original_title ?? r.original_name ?? '',
      /* The Turkish title from the same answer: in English "Interstellar", at the panel "Yıldızlararası". */
      catalogueTitleOf(r.translations?.translations) ?? '',
      ...altRaw.filter((a) => !a.iso_3166_1 || ['TR', 'US', 'GB'].includes(a.iso_3166_1)).map((a) => a.title)
    ]
      .map((s) => s.trim())
      .filter((s, i, arr) => s.length > 1 && arr.indexOf(s) === i && s !== base.title)

    const certification =
      r.release_dates?.results
        ?.find((c) => c.iso_3166_1 === 'TR' || c.iso_3166_1 === 'US')
        ?.release_dates.map((d) => d.certification)
        .find((c) => c) ??
      r.content_ratings?.results?.find((c) => c.iso_3166_1 === 'TR' || c.iso_3166_1 === 'US')?.rating ??
      null

    return {
      ...base,
      /* Many films have no Turkish plot on TMDB; one from the same answer beats an empty page. */
      overview: overviewFallback(base.overview, r.translations?.translations, r.original_language),
      poster: ownPoster,
      genres: (r.genres ?? []).map((g) => g.name),
      runtime: r.runtime ?? null,
      seasons: r.number_of_seasons ?? null,
      logo: await logoOf(kind, base, r, ttl),
      tagline: r.tagline ?? '',
      status: r.status ?? '',
      originalTitle: r.original_title ?? r.original_name ?? base.title,
      originalLanguage: r.original_language ?? '',
      alternativeTitles,
      keywords: keywordList.slice(0, 18),
      cast: fullCast.slice(0, CAST_MAX),
      /* The details sheet's full list: the same answer, nothing more asked of TMDB. */
      fullCast,
      crew: (r.credits?.crew ?? [])
        .filter((c) => CREW_JOBS.includes(c.job ?? ''))
        .map((c) => ({ id: c.id, name: c.name, job: c.job ?? '' })),
      releaseDate: r.release_date || r.first_air_date || null,
      lastAirDate: r.last_air_date || null,
      episodeCount: r.number_of_episodes || null,
      budget: r.budget || null,
      revenue: r.revenue || null,
      languages: (r.spoken_languages ?? []).map((language) => languageName(language)).filter((name) => name !== ''),
      studios: (r.production_companies ?? []).map((company) => company.name).slice(0, 6),
      /*
       * The director first: TMDB lists the crew in its own order, and four writers ahead of him (Iron Man) left the
       * page with no "Yönetmen" line and no director's row once the list was cut to four.
       */
      directors: (r.credits?.crew ?? [])
        .filter((c) => DIRECTOR_JOBS.includes(c.job ?? ''))
        .sort((a, b) => DIRECTOR_JOBS.indexOf(a.job ?? '') - DIRECTOR_JOBS.indexOf(b.job ?? ''))
        .slice(0, 4)
        .map((c) => ({ id: c.id, name: c.name, job: c.job ?? '', profile: c.profile_path ?? null })),
      trailerKey: pickTrailer(r.videos?.results, config().TMDB_LANG.slice(0, 2)),
      /* From the same answer. One in a language has the title printed on it: the page already says the title. */
      secondBackdrop: r.images?.backdrops?.find((b) => !b.iso_639_1 && b.file_path !== r.backdrop_path)?.file_path ?? null,
      /* The rest of the same answer's pictures: nothing more is asked of TMDB until the viewer looks at one. */
      gallery: titleGallery(
        { backdrop: base.backdrop, poster: ownPoster, backdrops: r.images?.backdrops ?? [], posters: r.images?.posters ?? [] },
        config().TMDB_LANG
      ),
      certification,
      countries: (r.production_countries ?? []).map((c) => countryName(c)).slice(0, 2),
      networks: (r.networks ?? r.production_companies ?? []).map((n) => n.name).slice(0, 3),
      voteCount: r.vote_count ?? 0,
      episodeRuntime: r.episode_run_time?.[0] ?? null,
      seasonsList: (r.seasons ?? [])
        .filter((s) => s.season_number > 0)
        .map((s) => ({
          number: s.season_number,
          name: s.name,
          episodes: s.episode_count,
          air: s.air_date ?? null,
          poster: s.poster_path ?? null,
          overview: s.overview ?? ''
        })),
      collection: r.belongs_to_collection
        ? { id: r.belongs_to_collection.id, name: r.belongs_to_collection.name }
        : null,
      genreIds: (r.genres ?? []).map((g) => g.id),
      keywordIds: keywordList.map((keyword) => keyword.id),
      /* From the same answer: the studio row picks a franchise studio among them, the network row a channel. */
      companies: kind === 'movie' ? (r.production_companies ?? []).map((c) => ({ id: c.id, name: c.name })) : [],
      tvNetworks: kind === 'tv' ? (r.networks ?? []).map((n) => ({ id: n.id, name: n.name })) : [],
      creators: (r.created_by ?? []).map((person) => ({ id: person.id, name: person.name })),
      similar: withCatalogueTitles(
        (r.similar?.results ?? []).filter((x) => x.poster_path).slice(0, RELATED_CANDIDATES).map((x) => toItem(x, kind, map)),
        turkish?.similar?.results,
        kind
      ),
      recommendations: withCatalogueTitles(
        (r.recommendations?.results ?? []).filter((x) => x.poster_path).slice(0, RELATED_CANDIDATES).map((x) => toItem(x, kind, map)),
        turkish?.recommendations?.results,
        kind
      ),
      imdbId: r.external_ids?.imdb_id ?? null,
      watch: ((): WatchOptions => {
        const region = r['watch/providers']?.results?.[config().TMDB_REGION]
        return {
          link: region?.link ?? null,
          flatrate: toWatchProviders(region?.flatrate),
          rent: toWatchProviders(region?.rent),
          buy: toWatchProviders(region?.buy),
          /* TMDB splits ad-supported and free tiers; both are free to watch. */
          free: [...toWatchProviders(region?.free), ...toWatchProviders(region?.ads)]
        }
      })()
    }
  },

  /** Titles, matching keywords and people, so a search can pivot to a topic or a name. */
  /**
   * One request for someone's page: particulars, credits and portraits. Where
   * TMDB has no biography in the interface language the English one fills the
   * gap, since a missing biography is the common case for anyone not famous in
   * Turkey; when that cannot be read either, the page goes without. In another
   * language than Turkish the credits are read in Turkish too, so the films the
   * provider has are found under the names the panel uses.
   */
  async person(id: number): Promise<PersonDetail> {
    const ttl = 6 * 3600_000
    const [{ map }, body, turkish] = await Promise.all([
      genres(),
      call<RawPersonDetail>(`/person/${id}`, { append_to_response: 'combined_credits,images' }, ttl),
      /* Their credits in Turkish, for the names the panel uses (none asked in Turkish). */
      inCatalogueLanguage<NonNullable<RawPersonDetail['combined_credits']>>(`/person/${id}/combined_credits`, {}, ttl)
    ])
    let biography = body.biography?.trim() || null
    if (!biography && !config().TMDB_LANG.startsWith('en')) {
      const english = await call<RawPersonDetail>(`/person/${id}`, { language: 'en-US' }, ttl).catch(() => null)
      biography = english?.biography?.trim() || null
    }
    const cast = body.combined_credits?.cast ?? []
    /* Once each, most popular first: someone playing two roles in one title is listed twice. */
    const creditsOf = (kind: MediaKind): TmdbItem[] => {
      const seen = new Set<number>()
      const credits = cast
        .filter((row) => row.media_type === kind && row.poster_path && !seen.has(row.id) && seen.add(row.id))
        .sort((a, b) => (b.popularity ?? 0) - (a.popularity ?? 0))
        .map((row) => toItem(row, kind, map))
      return withCatalogueTitles(credits, turkish?.cast, kind)
    }
    const photos = [body.profile_path, ...(body.images?.profiles ?? []).map((image) => image.file_path)].filter(
      (path): path is string => Boolean(path)
    )
    return {
      id: body.id,
      name: body.name ?? '',
      photos: [...new Set(photos)].slice(0, PERSON_PHOTOS),
      biography,
      birthday: body.birthday || null,
      deathday: body.deathday || null,
      placeOfBirth: body.place_of_birth?.trim() || null,
      films: creditsOf('movie'),
      series: creditsOf('tv')
    }
  },

  async searchRich(q: string): Promise<SearchResult> {
    if (!q.trim()) return { titles: [], keywords: [], people: [] }
    const [titles, keywords, people] = await Promise.all([
      this.search(q),
      call<{ results: Keyword[] }>('/search/keyword', { query: q }, 6 * 3600_000)
        .then((r) => r.results.slice(0, 5))
        .catch(() => [] as Keyword[]),
      this.searchPeople(q).catch(() => [] as PersonHit[])
    ])
    return { titles, keywords, people }
  },

  /** Episode list for one season, used by the detail page. */
  async season(tvId: number, seasonNumber: number): Promise<SeasonDetail> {
    const r = await call<{
      name?: string
      overview?: string
      poster_path?: string | null
      air_date?: string | null
      season_number?: number
      episodes?: {
        episode_number: number
        name?: string
        overview?: string
        still_path?: string | null
        air_date?: string | null
        runtime?: number | null
        vote_average?: number
      }[]
    }>(`/tv/${tvId}/season/${seasonNumber}`, {}, 6 * 3600_000)

    return {
      number: r.season_number ?? seasonNumber,
      name: r.name ?? `${seasonNumber}. Sezon`,
      overview: r.overview ?? '',
      poster: r.poster_path ?? null,
      air: r.air_date ?? null,
      episodes: (r.episodes ?? []).map((e) => ({
        number: e.episode_number,
        name: e.name ?? t('season.episode', { n: e.episode_number }),
        overview: e.overview ?? '',
        still: e.still_path ?? null,
        air: e.air_date ?? null,
        runtime: e.runtime ?? null,
        rating: Math.round((e.vote_average ?? 0) * 10) / 10
      }))
    }
  },

  /**
   * One entry point for the search page. With a text query TMDB ignores filters,
   * so the result is filtered and sorted here and the UI says so.
   */
  async discover(f: DiscoverFilters): Promise<DiscoverResult> {
    if (f.kind === 'all') return discoverBoth(f, (side) => tmdb.discover(side))
    /*
     * A person's work comes from their own credits rather than /discover.
     * Measured: /discover/movie?with_cast= filters correctly, but the tv
     * endpoint ignores it and returns the whole catalogue — 20001 results for
     * any id. combined_credits is exact for both and costs one request.
     */
    const kind = f.kind
    if (f.person) {
      const { map } = await genres()
      const res = await call<{ cast?: (RawItem & { media_type?: string })[] }>(
        `/person/${f.person.id}/combined_credits`,
        {},
        6 * 3600_000
      )
      const wanted = (res.cast ?? [])
        .filter((row) => row.media_type === kind && row.poster_path)
        .map((row) => toItem(row, kind, map))
      /* The same title can appear twice when someone plays two roles in it. */
      const unique = wanted.filter((item, i, all) => all.findIndex((x) => x.id === item.id) === i)
      const ordered = applyLocalFilters(unique, f)
      const size = 20
      return {
        items: ordered.slice((f.page - 1) * size, f.page * size),
        page: f.page,
        totalPages: Math.max(1, Math.ceil(ordered.length / size)),
        totalResults: ordered.length,
        filteredLocally: true
      }
    }

    if (f.query.trim()) {
      const paged = await listPaged(`/search/${f.kind}`, f.kind, {
        query: f.query.trim(),
        page: f.page,
        include_adult: 'false'
      })
      const byGenre = f.genreIds.length
        ? paged.items.filter((item) => item.genres.length === 0 || item.genres.some(() => true))
        : paged.items
      return { ...paged, items: applyLocalFilters(byGenre, f), filteredLocally: true }
    }

    const dateField = f.kind === 'movie' ? 'primary_release_date' : 'first_air_date'
    const paged = await listPaged(`/discover/${f.kind}`, f.kind, {
      sort_by: f.sort === 'title.asc' ? 'popularity.desc' : f.sort,
      page: f.page,
      include_adult: 'false',
      with_genres: f.genreIds.length ? f.genreIds.join(',') : undefined,
      with_keywords: f.keywordIds.length ? f.keywordIds.join(',') : undefined,
      with_original_language: f.language ?? undefined,
      [`${dateField}.gte`]: f.yearFrom ? `${f.yearFrom}-01-01` : undefined,
      [`${dateField}.lte`]: f.yearTo ? `${f.yearTo}-12-31` : undefined,
      'vote_average.gte': f.minRating ?? undefined,
      'vote_count.gte': f.minVotes ?? undefined
    })

    const items = f.sort === 'title.asc' ? [...paged.items].sort((a, b) => a.title.localeCompare(b.title, 'tr')) : paged.items
    return { ...paged, items, filteredLocally: false }
  }
}
