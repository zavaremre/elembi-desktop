import { useCallback, useEffect, useMemo, useState } from 'react'
import { useAsync, type AsyncState } from './useAsync'
import { useGenreRails, type GenreRails } from './useGenreRails'
import { useTeamBadges } from './useTeamBadges'
import { useCatalogueGroups } from './useTitleGroups'
import { pickFeatured } from '@/lib/channels'
import { buildProviderIndex, type ProviderIndex } from '@/lib/providerIndex'
import { newestWithArt, providerSlide, type HeroSlide } from '@/lib/heroSlides'
import { matchTmdb } from '@/lib/providerTmdb'
import type { TitleGroups } from '@/lib/titleGroups'
import { withoutAdult } from '@/lib/adult'
import type {
  Channel,
  FeedCredit,
  Genre,
  Match,
  NowNext,
  ProviderStatus,
  TmdbItem,
  TrendingPerson,
  VodItem,
  WatchProvider
} from '@shared/types'

const HERO_COUNT = 10
/** How often the matches are asked for again, for scores and what is live. */
const MATCH_REFRESH_MS = 5 * 60_000
/** The provider filter removes most of a single page, so several are fetched. */
const POPULAR_PAGES = 5
const RAIL_LIMIT = 40
const LIVE_RAIL_COUNT = 10
/* TMDB rows try again by themselves, as the error card promises; the panel's never do (CLAUDE.md, panel requests). */
const TMDB_RETRY = { retryAfterMs: 30_000 }

export interface HomeData {
  /** Empty data once loaded means there is nothing to show: the home draws no hero then. */
  hero: AsyncState<HeroSlide[]>
  movies: AsyncState<TmdbItem[]>
  series: AsyncState<TmdbItem[]>
  matches: AsyncState<Match[]>
  /** The sources the matches' listings ask to be named with. */
  matchCredits: AsyncState<FeedCredit[]>
  /** What mixed places may show: without adult entries until the viewer says they are over 18. */
  channels: AsyncState<Channel[]>
  vod: AsyncState<VodItem[]>
  providerSeries: AsyncState<VodItem[]>
  /** The whole catalogue, adult categories included, for Films, Series and Live TV, which keep them behind the question. */
  allChannels: AsyncState<Channel[]>
  allVod: AsyncState<VodItem[]>
  allSeries: AsyncState<VodItem[]>
  /** Which entries of the whole catalogue are one title: every list shows one card for them. */
  groups: TitleGroups
  /** TMDB's services for the region, for logos on the platform cards. */
  watchProviders: AsyncState<WatchProvider[]>
  /** TMDB's best rated films and series the provider carries, for the Films and Series bento. */
  topRated: { movie: TmdbItem[]; tv: TmdbItem[] }
  /** TMDB's trending films and series the provider carries, for Search's popular searches. */
  trending: AsyncState<TmdbItem[]>
  /** The cast of this week's trending titles. */
  people: AsyncState<TrendingPerson[]>
  genres: AsyncState<Genre[]>
  featured: Channel[]
  guide: Map<number, NowNext>
  /** Home's rows of the provider's titles by TMDB genre. */
  genreRails: GenreRails
  status: AsyncState<ProviderStatus>
  teamBadges: Map<string, string>
  providerIndex: ProviderIndex
  /** True when the title can actually be played from the provider catalogue. */
  isPlayable: (item: TmdbItem) => boolean
  /** Asks for the matches again now, as the five-minute refresh does. */
  reloadMatches: () => void
  /** After a newer guide came: what is on the featured channels and the matches, from the kept guide. */
  reloadGuide: () => void
  /** Re-reads everything; with refresh, the panel is asked again instead of the saved copies. */
  reload: (refresh: boolean) => void
}

function dedupe(items: TmdbItem[]): TmdbItem[] {
  const seen = new Set<string>()
  return items.filter((item) => {
    const key = `${item.kind}-${item.id}`
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}

/**
 * Loads every rail on the home screen; each request fails on its own without blanking the page. heroActive is
 * false while Home is out of sight (another page, the player over it, the window hidden): the hero's own TMDB
 * lookups wait for it (decision 2026-12-20).
 */
export function useHomeData(adultConfirmed: boolean, heroActive: boolean): HomeData {
  const [nonce, setNonce] = useState(0)

  const trending = useAsync(() => window.elembi.tmdb.trending(), [nonce], TMDB_RETRY)
  const movies = useAsync(async () => {
    const pages = await Promise.all(
      Array.from({ length: POPULAR_PAGES }, (_, i) => window.elembi.tmdb.popularMovies(i + 1))
    )
    return dedupe(pages.flat())
  }, [nonce], TMDB_RETRY)
  const series = useAsync(async () => {
    const pages = await Promise.all(
      Array.from({ length: POPULAR_PAGES }, (_, i) => window.elembi.tmdb.popularTv(i + 1))
    )
    return dedupe(pages.flat())
  }, [nonce], TMDB_RETRY)
  const genres = useAsync(() => window.elembi.tmdb.genres(), [nonce], TMDB_RETRY)
  const topRated = useAsync(() => window.elembi.tmdb.topRated('movie'), [nonce], TMDB_RETRY)
  /* For the Series page's bento, as the films' list is for the Films page's. TMDB only, never the panel. */
  const topRatedSeries = useAsync(() => window.elembi.tmdb.topRated('tv'), [nonce], TMDB_RETRY)

  const allChannels = useAsync(() => window.elembi.iptv.channels(), [nonce])
  /* Scores and what is live move on while the app stays open; the main process
     works them out at most every five minutes, so asking as often costs nothing. */
  const [matchTick, setMatchTick] = useState(0)
  /*
   * Only while the viewer has the window: an expired guide or channel list is read again by the next tick, and the
   * panel must not hear from an app left behind other windows (a forgotten idle socket is what a router resets).
   */
  useEffect(() => {
    let missed = false
    const tick = (): void => {
      if (document.hasFocus()) setMatchTick((n) => n + 1)
      else missed = true
    }
    const handleFocus = (): void => {
      if (!missed) return
      missed = false
      setMatchTick((n) => n + 1)
    }
    const timer = window.setInterval(tick, MATCH_REFRESH_MS)
    window.addEventListener('focus', handleFocus)
    return () => {
      window.clearInterval(timer)
      window.removeEventListener('focus', handleFocus)
    }
  }, [])
  const matches = useAsync(() => window.elembi.iptv.matches(), [nonce, matchTick])
  /* Read after the matches, whose listings they are for; without them the page only lacks its line. */
  const matchCredits = useAsync(() => window.elembi.iptv.matchCredits(), [matches.data])
  const allVod = useAsync(() => window.elembi.iptv.vod(), [nonce])
  const allSeries = useAsync(() => window.elembi.iptv.series(), [nonce])
  /* Filtered once per list and answer, so every row below reads the same arrays. */
  const channels = useShown(allChannels, adultConfirmed)
  const vod = useShown(allVod, adultConfirmed)
  const providerSeries = useShown(allSeries, adultConfirmed)
  const watchProviders = useAsync(() => window.elembi.tmdb.watchProviders(), [nonce], TMDB_RETRY)
  const people = useAsync(() => window.elembi.tmdb.trendingPeople(), [nonce], TMDB_RETRY)
  const status = useAsync(() => window.elembi.iptv.status(), [nonce])
  const teamBadges = useTeamBadges(matches.data ?? [])
  const groups = useCatalogueGroups(allVod.data, allSeries.data)
  const genreRails = useGenreRails(genres.data, vod.data, providerSeries.data, groups)

  /* Indexed once per refresh: a per-title scan of ~11k entries would stall rendering. */
  const providerIndex = useMemo(
    () => buildProviderIndex([...(vod.data ?? []), ...(providerSeries.data ?? [])]),
    [vod.data, providerSeries.data]
  )
  const isPlayable = useCallback((item: TmdbItem): boolean => providerIndex.has(item), [providerIndex])

  const playableMovies = useMemo(
    () => (movies.data ?? []).filter(isPlayable).slice(0, RAIL_LIMIT),
    [movies.data, isPlayable]
  )
  const playableSeries = useMemo(
    () => (series.data ?? []).filter(isPlayable).slice(0, RAIL_LIMIT),
    [series.data, isPlayable]
  )

  /**
   * The TV's hero (apps/tv-android home/HomeData.kt hero()): TMDB's popular films the provider carries, in
   * TMDB's order, the first ten, so its play button always works.
   */
  const heroCandidates = useMemo(() => {
    const pool = movies.data ?? []
    const seen = new Set<string>()
    const picked: TmdbItem[] = []
    for (const item of pool) {
      const key = `${item.kind}-${item.id}`
      if (seen.has(key)) continue
      seen.add(key)
      if (!item.backdrop || !isPlayable(item)) continue
      picked.push(item)
      if (picked.length === HERO_COUNT) break
    }
    return picked
  }, [movies.data, isPlayable])

  /*
   * Render what the list endpoints gave us, then fill in logos and runtimes, once Home is in sight. Kept by the
   * titles rather than the list object, so a list rebuilt with the same films (an 18+ answer, the refresh button
   * pressed in Settings) keeps its logos on the way back to Home instead of blinking to plain names and asking again.
   */
  const heroKey = heroCandidates.map((item) => `${item.kind}-${item.id}`).join(',')
  const [heroDetails, setHeroDetails] = useState<{ key: string; items: TmdbItem[] } | null>(null)
  const heroDressed = heroDetails?.key === heroKey
  useEffect(() => {
    if (!heroActive || heroDressed || heroCandidates.length === 0) return
    let alive = true
    Promise.all(heroCandidates.map((item) => window.elembi.tmdb.detail(item.kind, item.id).catch(() => item))).then((full) => {
      if (alive) setHeroDetails({ key: heroKey, items: full })
    })
    return () => {
      alive = false
    }
  }, [heroCandidates, heroKey, heroActive, heroDressed])

  /*
   * None of TMDB's popular films is at the provider (a small catalogue, the demo panel, TMDB unreachable): the
   * provider's newest films with a picture stand in, dressed by TMDB where it knows them. TMDB only; the
   * films' list is the one already loaded, so the panel is never asked for this.
   */
  const [fallback, setFallback] = useState<{ pool: VodItem[]; slides: HeroSlide[] } | null>(null)
  /* A fallback already on screen stays while TMDB's rows try again by themselves, so the hero does not flicker. */
  const needsFallback = !vod.loading && heroCandidates.length === 0 && (!movies.loading || fallback !== null)
  const fallbackPool = useMemo(
    () => (needsFallback ? newestWithArt(vod.data ?? [], HERO_COUNT) : []),
    [needsFallback, vod.data]
  )
  const fallbackReady = fallback !== null && fallback.pool === fallbackPool
  useEffect(() => {
    if (!heroActive || fallbackReady || fallbackPool.length === 0) return
    let alive = true
    /* An adult title is never sent to TMDB (mobile 851e2df): it keeps the provider's own cover and name. */
    Promise.all(fallbackPool.map((item) => (item.adult ? null : matchTmdb(item.name, 'movie').catch(() => null)))).then((matches) => {
      if (!alive) return
      const slides = fallbackPool.flatMap((item, i) => providerSlide(item, matches[i] ?? null) ?? [])
      setFallback({ pool: fallbackPool, slides })
    })
    return () => {
      alive = false
    }
  }, [fallbackPool, heroActive, fallbackReady])

  /* Until the detail lookup answers, the list entries themselves are shown, so the hero never blinks out. */
  const popularSlides: HeroSlide[] = heroDetails && heroDressed ? heroDetails.items : heroCandidates
  let heroData: HeroSlide[] | null = null
  if (popularSlides.length > 0) heroData = popularSlides
  else if (fallback && fallbackReady) heroData = fallback.slides
  else if (needsFallback && fallbackPool.length === 0) heroData = []
  const hero: AsyncState<HeroSlide[]> = { data: heroData, loading: heroData === null, error: movies.error }

  const featured = channels.data ? pickFeatured(channels.data, LIVE_RAIL_COUNT) : []

  const [guide, setGuide] = useState<Map<number, NowNext>>(new Map())
  const [guideTick, setGuideTick] = useState(0)

  useEffect(() => {
    if (featured.length === 0) return
    let alive = true

    Promise.all(
      featured.map(async (channel) => {
        const nowNext = await window.elembi.iptv.nowNext(channel.id).catch(() => null)
        return [channel.id, nowNext] as const
      })
    ).then((pairs) => {
      if (!alive) return
      const next = new Map<number, NowNext>()
      for (const [id, nowNext] of pairs) if (nowNext) next.set(id, nowNext)
      setGuide(next)
    })

    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [featured.map((c) => c.id).join(','), nonce, guideTick])

  const reload = useCallback((refresh: boolean) => {
    if (!refresh) return setNonce((n) => n + 1)
    window.elembi.app
      .refresh()
      .then(() => setNonce((n) => n + 1))
      .catch(() => setNonce((n) => n + 1))
  }, [])

  const reloadMatches = useCallback(() => setMatchTick((n) => n + 1), [])
  const reloadGuide = useCallback(() => {
    setGuideTick((n) => n + 1)
    reloadMatches()
  }, [reloadMatches])

  const topRatedAtProvider = useMemo(
    () => ({ movie: (topRated.data ?? []).filter(isPlayable), tv: (topRatedSeries.data ?? []).filter(isPlayable) }),
    [topRated.data, topRatedSeries.data, isPlayable]
  )

  const trendingAtProvider = useMemo(() => (trending.data ?? []).filter(isPlayable), [trending.data, isPlayable])

  return {
    hero,
    trending: { ...trending, data: trending.data ? trendingAtProvider : null },
    topRated: topRatedAtProvider,
    movies: { ...movies, data: playableMovies },
    series: { ...series, data: playableSeries },
    matches,
    matchCredits,
    channels,
    vod,
    providerSeries,
    allChannels,
    allVod,
    allSeries,
    groups,
    watchProviders,
    people,
    genres,
    featured,
    guide,
    genreRails,
    status,
    teamBadges,
    providerIndex,
    isPlayable,
    reloadMatches,
    reloadGuide,
    reload
  }
}

/** The list as mixed places show it, the same object while neither the answer nor the confirmation changed. */
function useShown<T extends { adult?: boolean }>(state: AsyncState<T[]>, confirmed: boolean): AsyncState<T[]> {
  const data = useMemo(() => (state.data ? withoutAdult(state.data, confirmed) : state.data), [state.data, confirmed])
  return data === state.data ? state : { ...state, data }
}
