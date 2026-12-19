import { useState } from 'react'
import { useT } from '@/i18n'
import { favoriteKey, type Favorites } from '@/hooks/useFavorites'
import { FavoriteButton } from './FavoriteButton'
import { TitleStage, VersionCards } from './TitleStage'
import { NoticeCard } from './NoticeCard'
import { PersonCard } from './PersonCard'
import { PosterCard } from './PosterCard'
import { SeasonEpisodes } from './SeasonEpisodes'
import { Row } from './Row'
import { TitleDetails } from './TitleDetails'
import { TrailerModal } from './TrailerModal'
import { WatchOptionsPanel } from './WatchOptionsPanel'
import { dur, score } from '@/lib/fmt'
import { backdrop, logo, poster } from '@/lib/img'
import type { EpisodeSource } from '@/hooks/usePlayback'
import type { EpisodeTarget } from '@/lib/episodes'
import type { ProviderMatchState } from '@/lib/match'
import type { Keyword, Progress, TmdbDetail, TmdbItem, VodItem } from '@shared/types'
import { useCollection } from '@/hooks/useCollection'
import { useDirectorFilms } from '@/hooks/useDirectorFilms'
import { directorRow } from '@/lib/directorFilms'

interface DetailPageProps {
  detail: TmdbDetail | null
  loading: boolean
  error: string | null
  /** Asks TMDB again after the page failed to load. */
  onRetry?: () => void
  match: ProviderMatchState
  favorites: Favorites
  onPlay: (match: VodItem) => void
  onOpenItem: (item: TmdbItem) => void
  onKeyword: (keyword: Keyword) => void
  onPerson: (person: { id: number; name: string }) => void
  onPlayEpisodes: (episodes: EpisodeTarget[], index: number, source: EpisodeSource) => void
  progress: Progress[]
  /** Only titles the provider carries are offered as related watching. */
  isPlayable: (item: TmdbItem) => boolean
  onManualSearch: (title: string) => void
  /** The provider's copies of the film (4K, dubbed, subtitled), as the TV's "Versions". */
  versions: VodItem[]
}

/**
 * A title's page as the TV draws it (apps/tv-android detail/FilmScreen.kt and SeriesScreen.kt): TMDB's
 * backdrop behind the page, the facts line, the title's logo, the score and genres, the plot, the
 * provider's versions of a film, Play, Trailer and the heart, and a film's poster at the right; a series
 * has no poster and its episodes follow as a row. Then the film series, the cast and the similar and
 * recommended titles the provider has, each a row.
 */
export function DetailPage({
  detail,
  loading,
  error,
  onRetry,
  match,
  favorites,
  onPlay,
  onOpenItem,
  onKeyword,
  onPerson,
  onPlayEpisodes,
  progress,
  isPlayable,
  onManualSearch,
  versions
}: DetailPageProps): React.JSX.Element {
  const t = useT()
  const [trailerOpen, setTrailerOpen] = useState(false)
  const [detailsOpen, setDetailsOpen] = useState(false)
  const [picked, setPicked] = useState<number | null>(null)
  /*
   * The series this film belongs to, kept to what the provider actually has —
   * listing a sequel that cannot be opened is worse than not mentioning it.
   *
   * Called before the loading branch below, not after: a hook that runs on only
   * some renders changes the hook count between them, which React treats as a
   * fatal error — and the page simply did not open.
   */
  const collection = useCollection(detail?.collection?.id ?? null)
  /* A film's director's other films; a series has creators, not one director, and gets no such row. */
  const director = detail && detail.kind === 'movie' ? (detail.directors.find((person) => person.job === 'Director') ?? null) : null
  const directorFilms = useDirectorFilms(director?.id ?? null)

  if (loading || !detail) {
    return (
      <main className="shell px-[var(--pad)] py-10">
        {error ? (
          <div className="py-[8vh]">
            <NoticeCard
              layout="stacked"
              icon="alert"
              title={t('detail.errorTitle')}
              message={error}
              actions={onRetry ? [{ label: t('common.retry'), onClick: onRetry }] : []}
            />
          </div>
        ) : (
          <p className="text-[14px] font-medium text-tx3">{t('search.loading')}</p>
        )}
      </main>
    )
  }

  const series = (collection.data ?? []).filter(isPlayable)

  const byDirector = director ? directorRow(directorFilms.data ?? [], detail.id, isPlayable) : []
  const similar = detail.similar.filter(isPlayable).filter((item) => item.id !== detail.id)
  const recommendations = detail.recommendations.filter(isPlayable).filter((item) => item.id !== detail.id)
  const tv = detail.kind === 'tv'
  const runtime = tv ? dur(detail.episodeRuntime, t) : dur(detail.runtime, t)
  const found = match.kind === 'found' ? match.item : null
  /* The copy Play opens: this page's own until another version is picked (FilmScreen.kt). */
  const chosen = versions.find((version) => version.id === picked) ?? found
  const watchedShare = (() => {
    const row = chosen ? progress.find((entry) => entry.key === `vod:${chosen.id}`) : null
    return row && row.duration > 0 ? row.position / row.duration : 0
  })()
  const resuming = watchedShare > 0 && watchedShare < 0.95
  const credit = !tv && detail.directors.length ? detail.directors.filter((d) => d.job === 'Director') : []
  const posterCards = (list: TmdbItem[]): React.JSX.Element[] =>
    list.map((item) => (
      <PosterCard key={item.id} title={item.title} image={poster(item.poster)} kind={item.kind} rating={item.rating} meta={item.year} onOpen={() => onOpenItem(item)} />
    ))

  return (
    <main className="pb-[calc(var(--u)*96)]">
      <TitleStage
        /* TMDB's backdrop behind the page, the poster only when TMDB has none (TitleHead.kt settle). */
        stageSrc={backdrop(detail.backdrop, 'w1280') ?? poster(detail.poster, 'w500')}
        posterSrc={tv ? undefined : poster(detail.poster, 'w500')}
        logoSrc={logo(detail.logo)}
        title={detail.title}
        kicker={[
          tv ? t('hero.kind.tv') : t('hero.kind.movie'),
          tv && detail.seasons ? t('season.seasons', { n: detail.seasons }) : null,
          detail.year,
          runtime,
          found?.group
        ]}
        rating={detail.rating > 0 ? score(detail.rating, t) : null}
        genres={detail.genres}
        plot={detail.overview}
        extra={
          <>
            {credit.length ? (
              <span className="text-[max(13px,calc(var(--u)*18))] font-medium text-white/55">
                {t('detail.director')} <span className="text-tx">{credit.map((d) => d.name).join(', ')}</span>
              </span>
            ) : null}
            {!tv && found && versions.length > 1 ? (
              <VersionCards
                heading={t('detail.versions')}
                picked={chosen?.id ?? found.id}
                onPick={setPicked}
                versions={versions.map((version) => ({
                  id: version.id,
                  label: version.group || (version.containerExt ?? '').toUpperCase() || t('detail.versions'),
                  sub: (version.containerExt ?? '').toUpperCase()
                }))}
              />
            ) : null}
          </>
        }
        actions={
          <>
            {match.kind === 'searching' ? (
              <span className="flex h-[max(38px,calc(var(--u)*64))] items-center text-[max(13px,calc(var(--u)*18))] font-medium text-white/55">{t('detail.searching')}</span>
            ) : chosen ? (
              <button type="button" onClick={() => onPlay(chosen)} className="btn-primary">
                <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M7 4.5v15l12-7.5z" />
                </svg>
                {tv ? t('common.play') : resuming ? t('common.resume') : t('common.play')}
              </button>
            ) : match.kind === 'unreleased' ? (
              <span className="flex h-[max(38px,calc(var(--u)*60))] items-center rounded-full bg-gold/14 px-[calc(var(--u)*24)] text-[max(13px,calc(var(--u)*18))] font-semibold text-gold">
                {t('detail.notAired')}
                {match.status ? ` · ${match.status}` : ''}
              </span>
            ) : (
              <span className="flex h-[max(38px,calc(var(--u)*60))] items-center rounded-full bg-white/10 px-[calc(var(--u)*24)] text-[max(13px,calc(var(--u)*18))] font-medium text-white/70">
                {t('detail.noMatch')}
              </span>
            )}

            {detail.trailerKey ? (
              <button type="button" onClick={() => setTrailerOpen(true)} className="btn-glass">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                  <rect x="3" y="5" width="18" height="14" rx="3" />
                  <path d="m10 9.5 4.5 2.5-4.5 2.5z" fill="currentColor" />
                </svg>
                {t('detail.trailer')}
              </button>
            ) : null}

            {/* The phones' "Devamını gör": the particulars and the whole cast, from the TMDB answer already here. */}
            <button type="button" onClick={() => setDetailsOpen(true)} aria-haspopup="dialog" className="btn-glass">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
                <circle cx="12" cy="12" r="9" />
                <path d="M12 11v5M12 8h.01" />
              </svg>
              {t('detail.seeDetails')}
            </button>

            <FavoriteButton
              variant="bar"
              active={favorites.has(favoriteKey(tv ? 'tmdb-tv' : 'tmdb-movie', detail.id))}
              onToggle={() =>
                favorites.toggle({
                  kind: tv ? 'tmdb-tv' : 'tmdb-movie',
                  id: detail.id,
                  title: detail.title,
                  image: poster(detail.poster, 'w500')
                })
              }
            />
            {resuming && !tv ? (
              <span className="block h-[max(3px,calc(var(--u)*4))] w-[calc(var(--u)*120)] overflow-hidden rounded-full bg-white/15">
                <i className="block h-full bg-live" style={{ width: `${Math.round(watchedShare * 100)}%` }} />
              </span>
            ) : null}
          </>
        }
        footer={
          match.kind === 'missing' || match.kind === 'unreleased' ? (
            <WatchOptionsPanel watch={detail.watch} title={detail.title} onManualSearch={() => onManualSearch(detail.title)} />
          ) : null
        }
      />

      {tv && detail.seasonsList.length > 0 ? (
        <SeasonEpisodes
          tvId={detail.id}
          showTitle={detail.title}
          seasons={detail.seasonsList}
          providerSeriesId={found?.kind === 'series' ? found.id : null}
          imdbId={detail.imdbId}
          progress={progress}
          onPlayEpisodes={onPlayEpisodes}
        />
      ) : null}

      {/* What the TV's title page adds under the head (TitleExtras.kt): the film series first, the cast,
          then the similar and recommended titles the provider has. */}
      <div className="pt-[calc(var(--u)*48)]">
        {series.length > 1 && detail.collection ? (
          <Row title={detail.collection.name} meta={t('detail.inProvider', { n: series.length })}>
            {posterCards(series)}
          </Row>
        ) : null}

        {detail.cast.length > 0 ? (
          <Row title={t('detail.castTitle')} meta={t('detail.cast', { n: detail.cast.length })}>
            {detail.cast.map((person) => (
              <PersonCard
                key={person.id}
                id={person.id}
                name={person.name}
                profile={person.profile}
                note={person.character}
                onOpen={() => onPerson({ id: person.id, name: person.name })}
              />
            ))}
          </Row>
        ) : null}

        {byDirector.length > 0 && director ? (
          <Row title={t('detail.directorFilms')} meta={director.name}>
            {posterCards(byDirector)}
          </Row>
        ) : null}

        {similar.length > 0 ? (
          <Row title={t('detail.similar')} meta={t('detail.inProvider', { n: similar.length })}>
            {posterCards(similar)}
          </Row>
        ) : null}

        {recommendations.length > 0 ? (
          <Row title={t('detail.recommended')} meta={t('detail.inProvider', { n: recommendations.length })}>
            {posterCards(recommendations)}
          </Row>
        ) : null}
      </div>

      <TitleDetails open={detailsOpen} detail={detail} onClose={() => setDetailsOpen(false)} onPerson={onPerson} />

      {trailerOpen && detail.trailerKey ? (
        <TrailerModal youtubeKey={detail.trailerKey} title={detail.title} onClose={() => setTrailerOpen(false)} />
      ) : null}
    </main>
  )
}
