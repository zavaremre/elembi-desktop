import { useMemo } from 'react'
import { useT } from '@/i18n'
import { ChannelCard } from '@/components/ChannelCard'
import { ContinueCard } from '@/components/ContinueCard'
import { Hero } from '@/components/Hero'
import { MatchCard } from '@/components/MatchCard'
import { PersonCard } from '@/components/PersonCard'
import { PlatformCard } from '@/components/PlatformCard'
import { PosterCard } from '@/components/PosterCard'
import { Row } from '@/components/Row'
import { useProviderPosters } from '@/hooks/useProviderPosters'
import { useRecentGuide } from '@/hooks/useRecentGuide'
import { useNow } from '@/hooks/useNow'
import { dur } from '@/lib/fmt'
import { favoriteKey, type Favorites } from '@/hooks/useFavorites'
import { addedLabel, recentlyAdded } from '@/lib/fresh'
import { titleKey } from '@/lib/genreRails'
import { buildPlatforms } from '@/lib/platforms'
import { poster } from '@/lib/img'
import { recentEntries } from '@/lib/recent'
import type { HomeData } from '@/hooks/useHomeData'
import type { Channel, Favorite, Genre, Match, Progress, RecentChannel, TmdbItem, VodItem } from '@shared/types'

/** Where a row's "see all" control should land. */
export type SeeAllTarget = 'popular-movies' | 'popular-series' | 'favorites'

interface HomeProps {
  data: HomeData
  favorites: Favorites
  progress: Progress[]
  recentChannels: RecentChannel[]
  onOpenTmdb: (item: TmdbItem) => void
  /** The hero's "İzle": a film plays, a series opens its episodes. */
  onPlayHero: (item: TmdbItem) => void
  onPlayMatch: (match: Match) => void
  onPlayVod: (item: VodItem) => void
  onPlayProgress: (item: Progress) => void
  onPlayChannel: (channel: Channel) => void
  onOpenGenre: (genre: Genre) => void
  onOpenPlatform: (name: string, categories: string[]) => void
  onOpenPerson: (person: { id: number; name: string }) => void
  onOpenFavorite: (row: Favorite) => void
  onSeeAll: (target: SeeAllTarget) => void
}

/** Skeleton rows held for the genres while TMDB's first answers are on their way. */
const GENRE_PLACEHOLDERS = 3
/* The shelf shows the latest; the full list stays with playback so older titles still resume. */
const CONTINUE_LIMIT = 20
/** How often the live-matches row moves on: matches leave it at the final whistle. */
const MATCH_CLOCK_MS = 30_000

/**
 * The home screen in the TV's order (elembi-mobile apps/native/src/tv/TvHomeScreen.tsx): the hero, what
 * was watched lately, the matches on now, the platforms, popular films and the series the provider
 * updated lately; then what the desktop had beside them (favourites, new in the catalogue, popular
 * series, the people of the week and a row per genre).
 */
export function Home({
  data,
  favorites,
  progress,
  recentChannels,
  onOpenTmdb,
  onPlayHero,
  onPlayMatch,
  onPlayVod,
  onPlayProgress,
  onPlayChannel,
  onOpenGenre,
  onOpenPlatform,
  onOpenPerson,
  onOpenFavorite,
  onSeeAll
}: HomeProps): React.JSX.Element {
  const t = useT()
  /* Kept memoised: matching ids walks the whole channel list, thousands long, on every render otherwise. */
  const recent = useMemo(
    () => recentEntries(recentChannels, data.channels.data ?? [], progress).slice(0, CONTINUE_LIMIT),
    [recentChannels, data.channels.data, progress]
  )
  const recentGuide = useRecentGuide(recent.flatMap((entry) => (entry.kind === 'channel' ? [entry.channel.id] : [])))
  /*
   * Read from the catalogue rather than from a list of platform names: these are
   * the provider's own series categories, so one it adds — or renames — appears
   * without a code change. Largest first, since that is roughly how interesting
   * they are, and singletons are left out as noise.
   */
  const platforms = useMemo(
    () => buildPlatforms(data.providerSeries.data ?? [], data.watchProviders.data ?? [], data.channels.data ?? [], t),
    [data.providerSeries.data, data.watchProviders.data, data.channels.data, t]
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

  return (
    <>
      <Hero items={data.hero.data ?? []} loading={data.hero.loading} onPlay={onPlayHero} onOpen={onOpenTmdb} />

      <main className="shell relative z-4 pt-2 pb-24">

        {recent.length > 0 ? (
          <Row title={t('row.continue')} skeleton="still">
            {recent.map((entry) =>
              entry.kind === 'channel' ? (
                <ChannelCard
                  key={entry.key}
                  channel={entry.channel}
                  guide={recentGuide.get(entry.channel.id) ?? null}
                  onPlay={() => onPlayChannel(entry.channel)}
                />
              ) : (
                <ContinueCard key={entry.key} item={entry.progress} onPlay={() => onPlayProgress(entry.progress)} />
              )
            )}
          </Row>
        ) : null}

        {liveMatches.length > 0 ? (
          <Row title={t('home.liveMatches')} meta={t('sport.liveCount', { n: liveMatches.length })}>
            {liveMatches.map((match) => (
              <MatchCard
                key={`${match.channelId}-${match.start}-${match.home}`}
                match={match}
                badges={data.teamBadges}
                now={now}
                onPlay={() => onPlayMatch(match)}
              />
            ))}
          </Row>
        ) : null}

        {platforms.length > 0 ? (
          <Row title={t('home.platforms')} meta={t('home.platforms.meta', { n: platforms.length })}>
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

        <Row
          title={t('row.popularMovies')}
          meta={data.movies.data ? t('detail.inProvider', { n: data.movies.data.length }) : undefined}
          loading={data.movies.loading || data.vod.loading}
          error={data.movies.error}
          empty={data.movies.data?.length === 0 ? t('row.empty.movies') : undefined}
          action={t('common.seeAll')}
          onAction={() => onSeeAll('popular-movies')}
        >
          {(data.movies.data ?? []).map((item) => (
            <PosterCard
              key={item.id}
              title={item.title}
              image={poster(item.poster)}
              rating={item.rating}
              meta={[item.year, dur(item.runtime, t)].filter(Boolean).join(' · ')}
              {...favOf(item.kind === 'tv' ? 'tmdb-tv' : 'tmdb-movie', item.id, item.title, poster(item.poster))}
              onOpen={() => onOpenTmdb(item)}
            />
          ))}
        </Row>

        {newEpisodes.length >= 4 ? (
          <Row title={t('home.newEpisodes')} meta={t('home.newEpisodes.meta')}>
            {newEpisodes.map((item) => {
              const image = artworkFor(`series-${item.id}`, item.cover)
              return (
                <PosterCard
                  key={`series-${item.id}`}
                  title={item.name}
                  image={image}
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
          <Row
            title={t('fav.title')}
            meta={t('common.count.titles', { n: favorites.rows.length })}
            tagline={t('fav.tagline')}
            action={t('common.seeAll')}
            onAction={() => onSeeAll('favorites')}
          >
            {favorites.rows.slice(0, 18).map((row) => (
              <PosterCard
                key={row.key}
                title={row.title}
                image={row.image}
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
          <Row title={t('home.fresh')} meta={t('home.fresh.provider')} tagline={t('home.fresh.tagline')}>
            {fresh.map((item) => (
              <PosterCard
                key={`${item.kind}-${item.id}`}
                title={item.name}
                image={artworkFor(`${item.kind === 'series' ? 'series' : 'vod'}-${item.id}`, item.cover)}
                rating={item.rating}
                meta={(() => {
                  const label = addedLabel(item.added)
                  return label ? t(label.key, { n: label.days }) : null
                })()}
                audio={item.audio}
                flag={item.kind === 'series' ? { text: t('row.badge.series'), tone: 'new' } : undefined}
                {...favOf(item.kind === 'series' ? 'series' : 'vod', item.id, item.name, artworkFor(`${item.kind === 'series' ? 'series' : 'vod'}-${item.id}`, item.cover))}
                onOpen={() => onPlayVod(item)}
              />
            ))}
          </Row>
        ) : null}

        <Row
          title={t('row.popularSeries')}
          meta={data.series.data ? t('detail.inProvider', { n: data.series.data.length }) : undefined}
          tagline={t('row.tagline.popular')}

          loading={data.series.loading || data.providerSeries.loading}
          error={data.series.error}
          empty={data.series.data?.length === 0 ? t('row.empty.series') : undefined}
          action={t('common.seeAll')}
          onAction={() => onSeeAll('popular-series')}
        >
          {(data.series.data ?? []).map((item) => (
            <PosterCard
              key={item.id}
              title={item.title}
              image={poster(item.poster)}
              rating={item.rating}
              meta={item.year}
              {...favOf(item.kind === 'tv' ? 'tmdb-tv' : 'tmdb-movie', item.id, item.title, poster(item.poster))}
              onOpen={() => onOpenTmdb(item)}
            />
          ))}
        </Row>

        {(data.people.data ?? []).length > 0 ? (
          <Row
            title={t('row.people')}
            tagline={t('row.tagline.week')}
            loading={data.people.loading}
          >
            {(data.people.data ?? []).map((person) => (
              <PersonCard
                key={person.id}
                id={person.id}
                name={person.name}
                profile={person.profile}
                /* Why they are on the list, which is more use than a job title. */
                note={person.titles[0]?.title}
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
              <Row
                key={`genre-${genre.id}`}
                title={genre.name}
                action={t('common.seeAll')}
                onAction={() => onOpenGenre(genre)}
              >
                {items.map((item) => {
                  const image = poster(facts.get(titleKey(item))?.poster) ?? item.cover
                  return (
                    <PosterCard
                      key={titleKey(item)}
                      title={item.name}
                      image={image}
                      rating={item.rating}
                      meta={item.group}
                      /* What the catalogue already says, and no more: the
                         dub-or-subtitle lookup is one panel request per film,
                         and the genre rows hold a few hundred of them. */
                      audio={item.audio}
                      flag={item.kind === 'series' ? { text: t('row.badge.series'), tone: 'new' } : undefined}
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
