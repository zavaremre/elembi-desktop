import { useCallback, useMemo, useState, type Dispatch, type SetStateAction } from 'react'
import { useT } from '@/i18n'
import { RecentChannelCard } from '@/components/RecentChannelCard'
import { CardMenu, type CardMenuItem } from '@/components/CardMenu'
import { ContinueCard } from '@/components/ContinueCard'
import { Hero } from '@/components/Hero'
import { LiveMatchesPanel } from '@/components/LiveMatchesPanel'
import { MatchCard } from '@/components/MatchCard'
import { PersonCard } from '@/components/PersonCard'
import { PlatformCard } from '@/components/PlatformCard'
import { PosterCard } from '@/components/PosterCard'
import { PageProblem } from '@/components/PageProblem'
import { Row } from '@/components/Row'
import { RowsUnavailable } from '@/components/RowsUnavailable'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { useProviderPosters } from '@/hooks/useProviderPosters'
import { useRecentGuide } from '@/hooks/useRecentGuide'
import { useNow } from '@/hooks/useNow'
import { useStickyError } from '@/hooks/useStickyError'
import { dur } from '@/lib/fmt'
import { favoriteKey, type Favorites } from '@/hooks/useFavorites'
import { addedLabel, recentlyAdded } from '@/lib/fresh'
import { titleKey } from '@/lib/genreRails'
import { categorySizes, platformShelves } from '@/lib/platforms'
import { poster } from '@/lib/img'
import { rowsProblem } from '@/lib/pageProblem'
import { recentEntries } from '@/lib/recent'
import { favoriteArtKind } from '@/lib/titleArt'
import { titleWithoutYear } from '@shared/title'
import type { HomeData } from '@/hooks/useHomeData'
import type { HeroSlide } from '@/lib/heroSlides'
import type { Channel, Favorite, Genre, LineHealth, Match, Progress, RecentChannel, TmdbItem, VodItem } from '@shared/types'

/** Where a row's "see all" control should land. */
export type SeeAllTarget = 'live-matches' | 'popular-movies' | 'popular-series' | 'favorites'

interface HomeProps {
  data: HomeData
  favorites: Favorites
  progress: Progress[]
  recentChannels: RecentChannel[]
  onOpenTmdb: (item: TmdbItem) => void
  /** The hero's "İzle": a film plays, a series opens its episodes. */
  onPlayHero: (item: HeroSlide) => void
  /** The player or a dialog covers Home, or the window is out of sight: the hero stands still. */
  heroPaused: boolean
  /** No network: the notice at the bottom says so, and the rows that failed because of it only step aside. */
  offline: boolean
  /** The hero's slide, kept by the app so Home comes back on the slide it left. */
  heroSlide: number
  onHeroSlide: Dispatch<SetStateAction<number>>
  /** The hero's own pause button, kept with its slide. */
  heroStopped: boolean
  onHeroStopped: Dispatch<SetStateAction<boolean>>
  onPlayMatch: (match: Match) => void
  onPlayVod: (item: VodItem) => void
  onPlayProgress: (item: Progress) => void
  onPlayChannel: (channel: Channel) => void
  onOpenGenre: (genre: Genre) => void
  onOpenPlatform: (name: string, categories: string[]) => void
  onOpenPerson: (person: { id: number; name: string }) => void
  onOpenFavorite: (row: Favorite) => void
  onSeeAll: (target: SeeAllTarget) => void
  /** The continue row's menu (the phones' long press): out of the row, or counted as seen. */
  onForgetProgress: (key: string) => void
  onMarkWatched: (key: string) => void
  onForgetRecentChannel: (id: number) => void
}

interface OpenMenu {
  label: string
  items: CardMenuItem[]
  at: { x: number; y: number }
  origin: HTMLElement
}

/* From this window width the live matches fit beside the hero; under it they are the row below. */
const PANEL_BESIDE = '(min-width: 1200px)'
/** Skeleton rows held for the genres while TMDB's first answers are on their way. */
const GENRE_PLACEHOLDERS = 3
/* The shelf shows the latest; the full list stays with playback so older titles still resume. */
const CONTINUE_LIMIT = 20
/** How often the live-matches row moves on: matches leave it at the final whistle. */
const MATCH_CLOCK_MS = 30_000
/* Home's own big notice is only ever TMDB's: the line's causes are App's (PageProblem in place of the page). */
const LINE_OK: LineHealth = { state: 'ok' }
const POPULAR_MOVIES = 'popular-movies'
const POPULAR_SERIES = 'popular-series'

/**
 * The home screen, drawn as the board "02 · Vitrin" (Emre, 2026-12-22) in the TV's order (elembi-mobile
 * apps/native/src/tv/TvHomeScreen.tsx): the hero with the matches on now beside it, what was watched lately,
 * the platforms, popular films and the series the provider updated lately; then what the desktop had beside
 * them (favourites, new in the catalogue, popular series, the people of the week and a row per genre).
 */
export function Home({
  data,
  favorites,
  progress,
  recentChannels,
  onOpenTmdb,
  onPlayHero,
  heroPaused,
  offline,
  heroSlide,
  onHeroSlide,
  heroStopped,
  onHeroStopped,
  onPlayMatch,
  onPlayVod,
  onPlayProgress,
  onPlayChannel,
  onOpenGenre,
  onOpenPlatform,
  onOpenPerson,
  onOpenFavorite,
  onSeeAll,
  onForgetProgress,
  onMarkWatched,
  onForgetRecentChannel
}: HomeProps): React.JSX.Element {
  const t = useT()
  const [menu, setMenu] = useState<OpenMenu | null>(null)
  const closeMenu = useCallback(() => {
    setMenu((open) => {
      /* Back to the card it came from, as a menu does; after this render, so the card is still there. */
      if (open) window.requestAnimationFrame(() => open.origin.isConnected && open.origin.focus())
      return null
    })
  }, [])

  /* The provider's own page for a title in the row: a film by its id, a series by its name (progress keeps the episode). */
  const pageFor = (item: Progress): VodItem | null =>
    item.kind === 'vod'
      ? (data.vod.data ?? []).find((vod) => vod.id === item.id) ?? null
      : (data.providerSeries.data ?? []).find((series) => series.name === item.title) ?? null

  /** The phones' set (useCardActions.ts): play, details, favourite, and out of the row; plus counting it as seen. */
  const progressMenu = (item: Progress, at: OpenMenu['at'], origin: HTMLElement): void => {
    const page = pageFor(item)
    const title = titleWithoutYear(item.title)
    const items: CardMenuItem[] = [{ key: 'play', label: t('common.resume'), run: () => onPlayProgress(item) }]
    if (page) {
      items.push({ key: 'details', label: t('hero.details'), run: () => onPlayVod(page) })
      const fav = favOf(page.kind === 'series' ? 'series' : 'vod', page.id, page.name, page.cover)
      items.push({ key: 'favorite', label: t(fav.favorite ? 'fav.remove' : 'fav.add'), run: fav.onToggleFavorite })
    }
    items.push(
      { key: 'watched', label: t('menu.markWatched'), run: () => onMarkWatched(item.key) },
      { key: 'forget', label: t('menu.removeRecent'), danger: true, run: () => onForgetProgress(item.key) }
    )
    setMenu({ label: t('menu.cardOptions', { name: title }), items, at, origin })
  }

  const channelMenu = (channel: Channel, at: OpenMenu['at'], origin: HTMLElement): void => {
    const fav = favOf('live', channel.id, channel.name, channel.logo)
    setMenu({
      label: t('menu.cardOptions', { name: channel.name }),
      items: [
        { key: 'play', label: t('common.play'), run: () => onPlayChannel(channel) },
        { key: 'favorite', label: t(fav.favorite ? 'fav.remove' : 'fav.add'), run: fav.onToggleFavorite },
        { key: 'forget', label: t('menu.removeRecent'), danger: true, run: () => onForgetRecentChannel(channel.id) }
      ],
      at,
      origin
    })
  }
  /* Kept memoised: matching ids walks the whole channel list, thousands long, on every render otherwise. */
  const recent = useMemo(
    () => recentEntries(recentChannels, data.channels.data ?? [], progress).slice(0, CONTINUE_LIMIT),
    [recentChannels, data.channels.data, progress]
  )
  const recentGuide = useRecentGuide(recent.flatMap((entry) => (entry.kind === 'channel' ? [entry.channel.id] : [])))
  /* The TV's platforms row (core platformShelves): one card per service, films and series together. */
  const platforms = useMemo(
    () =>
      platformShelves(
        categorySizes([...(data.vod.data ?? []), ...(data.providerSeries.data ?? [])]),
        data.watchProviders.data ?? [],
        data.channels.data ?? []
      ),
    [data.vod.data, data.providerSeries.data, data.watchProviders.data, data.channels.data]
  )

  /* What the subscription gained lately, films and series in one row. */
  const fresh = useMemo(
    () => recentlyAdded(data.vod.data ?? [], data.providerSeries.data ?? []),
    [data.vod.data, data.providerSeries.data]
  )
  /* Series the provider added or updated lately: the TV's "Yeni bölümler". */
  const newEpisodes = useMemo(() => fresh.filter((item) => item.kind === 'series'), [fresh])
  const now = useNow(MATCH_CLOCK_MS)
  const liveMatches = (data.matches.data ?? []).filter(
    (match) => match.start <= now && match.stop > now && match.tag !== 'replay' && match.tag !== 'highlights'
  )
  const heroItems = data.hero.data ?? []
  /* Loaded with nothing to show (no popular film at the provider and no film with a picture): no hero at all. */
  const hasHero = data.hero.loading || heroItems.length > 0
  /* Only the first read holds the panel's place; a refresh leaves the matches on screen. */
  const matchesLoading = data.matches.loading && !data.matches.data
  const isPanelBeside = useMediaQuery(PANEL_BESIDE) && hasHero
  const hasPanel = isPanelBeside && (matchesLoading || liveMatches.length > 0)
  const { rails: genreRails, loading: genresLoading, facts } = data.genreRails
  const tmdbPosters = useProviderPosters(fresh)
  /* Nothing until the lookup answers: showing the provider cover first and
     swapping to the TMDB poster afterwards reads as a glitch. */
  /* One place to turn either kind of item into the heart's two props. */
  const favOf = (kind: Favorite['kind'], id: number, title: string, image: string | null) => ({
    favorite: favorites.has(favoriteKey(kind, id)),
    onToggleFavorite: () => favorites.toggle({ kind, id, title, image })
  })

  const artworkFor = (key: string, cover: string | null): string | null =>
    poster(tmdbPosters.paths.get(key)) ?? (tmdbPosters.resolved.has(key) ? cover : null)

  /*
   * TMDB's two popular rows fail together for one reason: one calm line where the first was, not a card each, and
   * the whole page's notice when nothing else is on it (decision 2026-12-20). Kept while they retry by themselves.
   */
  const moviesError = useStickyError(data.movies)
  const seriesError = useStickyError(data.series)
  const settled =
    !data.channels.loading && !data.vod.loading && !data.providerSeries.loading && !data.hero.loading && !genresLoading
  const otherContent =
    (data.hero.data?.length ?? 0) > 0 ||
    recent.length > 0 ||
    liveMatches.length > 0 ||
    platforms.length > 0 ||
    (!moviesError && (data.movies.data?.length ?? 0) > 0) ||
    newEpisodes.length >= 4 ||
    favorites.rows.length > 0 ||
    fresh.length >= 4 ||
    (!seriesError && (data.series.data?.length ?? 0) > 0) ||
    (data.people.data?.length ?? 0) > 0 ||
    genreRails.length > 0
  const rows = rowsProblem(
    [
      { key: POPULAR_MOVIES, title: t('row.popularMovies'), error: moviesError },
      { key: POPULAR_SERIES, title: t('row.popularSeries'), error: seriesError }
    ],
    { explained: offline, otherContent, settled }
  )
  const calmAt = (key: string): React.JSX.Element | null =>
    rows.calm?.at === key ? <RowsUnavailable titles={rows.calm.titles} message={rows.calm.message} /> : null

  if (rows.page) {
    return <PageProblem input={{ line: LINE_OK, online: true, catalogueError: null, tmdbError: rows.page }} actions={{}} />
  }

  return (
    <>
      {hasHero ? (
        /* 876 : 400 of the content's 1296 at 1440, and 560 tall there; a low window takes what 84 % of it leaves. */
        <div
          className={`mb-[var(--section-gap)] grid h-[calc(min(calc(var(--u)*746.67),84vh-var(--header)))] flex-none gap-[var(--rail-gap)] px-[var(--pad)] ${
            hasPanel ? 'grid-cols-[minmax(0,876fr)_minmax(0,400fr)]' : 'grid-cols-[minmax(0,1fr)]'
          }`}
        >
          <Hero
            items={heroItems}
            loading={data.hero.loading}
            onPlay={onPlayHero}
            /* A slide TMDB does not know opens the provider's page, as its card would. */
            onOpen={(slide) => (slide.cover && slide.vod ? onPlayVod(slide.vod) : onOpenTmdb(slide))}
            paused={heroPaused}
            slide={heroSlide}
            onSlide={onHeroSlide}
            stopped={heroStopped}
            onStopped={onHeroStopped}
            isNarrow={hasPanel}
          />
          {hasPanel ? (
            <LiveMatchesPanel
              matches={liveMatches}
              loading={matchesLoading}
              badges={data.teamBadges}
              onPlay={onPlayMatch}
              onSeeAll={() => onSeeAll('live-matches')}
            />
          ) : null}
        </div>
      ) : null}

      <main className="shell relative z-4 pb-[calc(var(--u)*96)]">
        {!isPanelBeside && liveMatches.length > 0 ? (
          <Row
            title={t('home.liveMatches')}
            note={t('home.liveMatches.count', { n: liveMatches.length })}
            onSeeAll={() => onSeeAll('live-matches')}
          >
            {liveMatches.map((match) => (
              <div
                key={`${match.channelId}-${match.start}-${match.home}`}
                className="h-[max(140px,calc(var(--u)*200))] w-[max(260px,calc(var(--u)*400))]"
              >
                <MatchCard match={match} badges={data.teamBadges} onPlay={() => onPlayMatch(match)} />
              </div>
            ))}
          </Row>
        ) : null}

        {recent.length > 0 ? (
          <Row title={t('row.continue')} note={t('row.tagline.continue')}>
            {recent.map((entry) =>
              entry.kind === 'channel' ? (
                <RecentChannelCard
                  key={entry.key}
                  channel={entry.channel}
                  guide={recentGuide.get(entry.channel.id) ?? null}
                  onPlay={() => onPlayChannel(entry.channel)}
                  onMenu={(at, origin) => channelMenu(entry.channel, at, origin)}
                />
              ) : (
                <ContinueCard
                  key={entry.key}
                  item={entry.progress}
                  onPlay={() => onPlayProgress(entry.progress)}
                  onMenu={(at, origin) => progressMenu(entry.progress, at, origin)}
                />
              )
            )}
          </Row>
        ) : null}
        {menu ? <CardMenu label={menu.label} items={menu.items} at={menu.at} onClose={closeMenu} /> : null}

        {platforms.length > 0 ? (
          <Row title={t('home.platforms')} note={t('home.platforms.tagline')}>
            {platforms.map((entry) => (
              <PlatformCard
                key={entry.key}
                name={entry.name}
                count={entry.count}
                logo={entry.logo}
                categories={entry.categories}
                onClick={() => onOpenPlatform(entry.name, entry.categories)}
              />
            ))}
          </Row>
        ) : null}

        {calmAt(POPULAR_MOVIES)}
        {rows.hidden.has(POPULAR_MOVIES) ? null : (
          <Row
            title={t('row.popularMovies')}
            note={t('row.meta.tmdb')}
            onSeeAll={() => onSeeAll('popular-movies')}
            loading={rows.waiting.has(POPULAR_MOVIES) || data.movies.loading || data.vod.loading}
            empty={data.movies.data?.length === 0 ? t('row.empty.movies') : undefined}
          >
            {(data.movies.data ?? []).map((item) => (
              <PosterCard
                key={item.id}
                title={item.title}
                image={poster(item.poster)}
                rating={item.rating}
                meta={[item.year, dur(item.runtime, t)].filter(Boolean).join(' · ')}
                kind={item.kind}
                {...favOf(item.kind === 'tv' ? 'tmdb-tv' : 'tmdb-movie', item.id, item.title, poster(item.poster))}
                onOpen={() => onOpenTmdb(item)}
              />
            ))}
          </Row>
        )}

        {newEpisodes.length >= 4 ? (
          <Row title={t('home.newEpisodes')} note={t('home.newEpisodes.meta')}>
            {newEpisodes.map((item) => {
              const image = artworkFor(`series-${item.id}`, item.cover)
              return (
                <PosterCard
                  key={`series-${item.id}`}
                  title={item.name}
                  image={image}
                  kind="series"
                  pending={!tmdbPosters.resolved.has(`series-${item.id}`)}
                  rating={item.rating}
                  meta={(() => {
                    const label = addedLabel(item.added)
                    return label ? t(label.key, { n: label.days }) : null
                  })()}
                  audio={item.audio}
                  {...favOf('series', item.id, item.name, image)}
                  onOpen={() => onPlayVod(item)}
                />
              )
            })}
          </Row>
        ) : null}

        {favorites.rows.length > 0 ? (
          <Row title={t('fav.title')} note={t('fav.tagline')} onSeeAll={() => onSeeAll('favorites')}>
            {favorites.rows.slice(0, 18).map((row) => (
              <PosterCard
                key={row.key}
                title={row.title}
                image={row.image}
                kind={favoriteArtKind(row.kind)}
                favorite
                onToggleFavorite={() => favorites.toggle(row)}
                onOpen={() => onOpenFavorite(row)}
              />
            ))}
          </Row>
        ) : null}

        {/* Hidden rather than shown near-empty: a catalogue that gained nothing
            has nothing to say here. */}
        {fresh.length >= 4 ? (
          <Row title={t('home.fresh')} note={t('home.fresh.tagline')}>
            {fresh.map((item) => (
              <PosterCard
                key={`${item.kind}-${item.id}`}
                title={item.name}
                image={artworkFor(`${item.kind === 'series' ? 'series' : 'vod'}-${item.id}`, item.cover)}
                kind={item.kind === 'series' ? 'series' : 'vod'}
                /* Films and series share this row, so the fewer of the two say what they are. */
                badge={item.kind === 'series' ? t('row.badge.series') : null}
                pending={!tmdbPosters.resolved.has(`${item.kind === 'series' ? 'series' : 'vod'}-${item.id}`)}
                rating={item.rating}
                meta={(() => {
                  const label = addedLabel(item.added)
                  return label ? t(label.key, { n: label.days }) : null
                })()}
                audio={item.audio}
                {...favOf(item.kind === 'series' ? 'series' : 'vod', item.id, item.name, artworkFor(`${item.kind === 'series' ? 'series' : 'vod'}-${item.id}`, item.cover))}
                onOpen={() => onPlayVod(item)}
              />
            ))}
          </Row>
        ) : null}

        {calmAt(POPULAR_SERIES)}
        {rows.hidden.has(POPULAR_SERIES) ? null : (
          <Row
            title={t('row.popularSeries')}
            note={t('row.meta.tmdb')}
            onSeeAll={() => onSeeAll('popular-series')}
            loading={rows.waiting.has(POPULAR_SERIES) || data.series.loading || data.providerSeries.loading}
            empty={data.series.data?.length === 0 ? t('row.empty.series') : undefined}
          >
            {(data.series.data ?? []).map((item) => (
              <PosterCard
                key={item.id}
                title={item.title}
                image={poster(item.poster)}
                rating={item.rating}
                meta={item.year}
                kind={item.kind}
                {...favOf(item.kind === 'tv' ? 'tmdb-tv' : 'tmdb-movie', item.id, item.title, poster(item.poster))}
                onOpen={() => onOpenTmdb(item)}
              />
            ))}
          </Row>
        )}

        {(data.people.data ?? []).length > 0 ? (
          <Row title={t('row.people')} note={t('row.tagline.week')}>
            {(data.people.data ?? []).map((person) => (
              <PersonCard
                key={person.id}
                id={person.id}
                name={person.name}
                profile={person.profile}
                /* Why they are on the list, which is more use than a job title. */
                note={person.titles[0]?.title}
                size="poster"
                onOpen={() => onOpenPerson({ id: person.id, name: person.name })}
              />
            ))}
          </Row>
        ) : null}

        {genresLoading
          ? (data.genres.data ?? [])
              .filter((genre) => genre.kind === 'movie')
              .slice(0, GENRE_PLACEHOLDERS)
              .map((genre) => (
                <Row key={`genre-${genre.id}`} title={genre.name} loading>
                  {null}
                </Row>
              ))
          : genreRails.map(({ genre, items }) => (
              <Row key={`genre-${genre.id}`} title={genre.name} onSeeAll={() => onOpenGenre(genre)} endCard>
                {items.map((item) => {
                  const image = poster(facts.get(titleKey(item))?.poster) ?? item.cover
                  return (
                    <PosterCard
                      key={titleKey(item)}
                      title={item.name}
                      image={image}
                      kind={item.kind}
                      rating={item.rating}
                      meta={item.group}
                      /* What the catalogue already says, and no more: the
                         dub-or-subtitle lookup is one panel request per film,
                         and the genre rows hold a few hundred of them. */
                      audio={item.audio}
                      {...favOf(item.kind, item.id, item.name, image)}
                      onOpen={() => onPlayVod(item)}
                    />
                  )
                })}
              </Row>
            ))}
      </main>
    </>
  )
}
