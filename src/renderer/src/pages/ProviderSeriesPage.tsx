import { useState } from 'react'
import { useT } from '@/i18n'
import { FavoriteButton } from '@/components/FavoriteButton'
import { favoriteKey, type Favorites } from '@/hooks/useFavorites'
import { Art } from '@/components/Art'
import { NoticeCard } from '@/components/NoticeCard'
import { MetaChip, TitleStage } from '@/components/TitleStage'
import type { EpisodeSource } from '@/hooks/usePlayback'
import type { EpisodeTarget } from '@/lib/episodes'
import { useProviderSeries, type ProviderEpisode } from '@/hooks/useProviderSeries'
import { logo, poster } from '@/lib/img'
import { score } from '@/lib/fmt'
import { splitTitleYear } from '@shared/title'
import type { Progress, TmdbItem, VodItem } from '@shared/types'

type ProviderSeriesEpisodes = ProviderEpisode[]

interface ProviderSeriesPageProps {
  item: VodItem
  progress: Progress[]
  onPlayEpisodes: (episodes: EpisodeTarget[], index: number, source: EpisodeSource) => void
  favorites: Favorites
  onOpenTmdb: (item: TmdbItem) => void
}

function Skeleton({ className = '' }: { className?: string }): React.JSX.Element {
  return <span className={`block bg-white/8 motion-safe:animate-pulse ${className}`} aria-hidden="true" />
}

/** Season and episode list for a series in the provider catalogue. */
export function ProviderSeriesPage({ item, progress, onPlayEpisodes, favorites, onOpenTmdb }: ProviderSeriesPageProps): React.JSX.Element {
  const t = useT()
  const view = useProviderSeries(item)
  const [activeSeason, setActiveSeason] = useState<number | null>(null)

  const seasons = view.data?.seasons ?? []
  const current = activeSeason ?? seasons[0]?.season ?? null
  const episodes = seasons.find((season) => season.season === current)?.episodes ?? []
  const tmdb = view.data?.tmdb ?? null
  const watched = new Map(progress.map((row) => [row.key, row.duration > 0 ? row.position / row.duration : 0]))

  const toQueue = (seasonNumber: number, list: ProviderSeriesEpisodes): EpisodeTarget[] =>
    list.map((episode) => ({
      url: episode.url,
      title: item.name,
      sub: `${t('episode.seasonEpisode', { season: seasonNumber, episode: episode.num })}${episode.title ? ` · ${episode.title}` : ''}`,
      image: episode.still ?? item.cover,
      episodeId: episode.id,
      season: seasonNumber,
      episode: episode.num
    }))

  /** Everything is already loaded, so season switching inside the player is local. */
  const source: EpisodeSource = {
    seasons: seasons.map((season) => ({
      number: season.season,
      label: t('season.label', { n: season.season }),
      count: season.episodes.length
    })),
    activeSeason: current ?? 1,
    load: (seasonNumber) =>
      Promise.resolve(toQueue(seasonNumber, seasons.find((season) => season.season === seasonNumber)?.episodes ?? []))
  }

  /** The whole season is queued, so playback rolls into the next episode. */
  const queue: EpisodeTarget[] = episodes.map((episode) => ({
    url: episode.url,
    title: item.name,
    sub: `${t('episode.seasonEpisode', { season: current ?? 1, episode: episode.num })}${episode.title ? ` · ${episode.title}` : ''}`,
    image: episode.still ?? item.cover,
    episodeId: episode.id,
    season: current ?? undefined,
    episode: episode.num
  }))

  const { title, year } = splitTitleYear(item.name)

  return (
    <main className="pb-24">
      <TitleStage
        backdropPath={tmdb?.backdrop}
        /* Nothing until TMDB answers: showing the provider cover first and swapping to the poster
           afterwards reads as a flicker. */
        posterSrc={view.loading ? null : (poster(tmdb?.poster, 'w500') ?? item.cover)}
        logoSrc={view.loading ? null : logo(tmdb?.logo)}
        title={title}
        loading={view.loading}
        kicker={[
          t('hero.kind.tv'),
          view.data ? t('season.seasons', { n: seasons.length }) : null,
          view.data ? t('season.episodeCount', { n: view.data.episodeCount }) : null,
          year
        ]
          .filter(Boolean)
          .join(' · ')}
        meta={
          <>
            {item.rating ? <MetaChip strong>★ {score(item.rating, t)}</MetaChip> : null}
            <MetaChip>{item.group}</MetaChip>
            {item.country ? <MetaChip>{item.country}</MetaChip> : null}
          </>
        }
        overview={tmdb?.overview}
        actions={
          <>
            {episodes[0] ? (
              <button type="button" onClick={() => onPlayEpisodes(queue, 0, source)} className="btn-primary pr-6 pl-5">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 4.5v15l12-7.5z" /></svg>
                {t('season.playFirst')}
              </button>
            ) : null}
            {tmdb ? (
              <button type="button" onClick={() => onOpenTmdb(tmdb)} className="btn-glass">
                {t('detail.tmdbDetail')}
              </button>
            ) : null}
            <FavoriteButton
              variant="bar"
              active={favorites.has(favoriteKey('series', item.id))}
              onToggle={() =>
                favorites.toggle({
                  kind: 'series',
                  id: item.id,
                  title: item.name,
                  image: poster(tmdb?.poster, 'w500') ?? item.cover
                })
              }
            />
          </>
        }
      />

      <section className="shell mt-4 px-[var(--pad)]">
        <h2 className="section-title mb-4">{t('season.episodes')}</h2>
        {view.error ? (
          <div className="max-w-[560px]">
            <NoticeCard icon="alert" title={t('season.errorTitle')} message={view.error} />
          </div>
        ) : view.loading ? (
          <>
            <div className="flex gap-2 pb-4">
              {[0, 1, 2].map((i) => (
                <Skeleton key={i} className="h-9 w-24 rounded-full" />
              ))}
            </div>
            <div className="flex flex-col gap-2">
              {[0, 1, 2, 3, 4].map((i) => (
                <div key={i} className="flex items-center gap-4 rounded-[var(--radius-card)] bg-surf p-3">
                  <Skeleton className="aspect-video w-[148px] shrink-0 rounded-[12px]" />
                  <div className="flex min-w-0 flex-1 flex-col gap-2">
                    <Skeleton className="h-3.5 w-[42%] rounded-full" />
                    <Skeleton className="h-3 w-[24%] rounded-full" />
                  </div>
                </div>
              ))}
            </div>
          </>
        ) : seasons.length === 0 ? (
          <p className="text-[14px] font-medium text-tx3">{t('season.noList')}</p>
        ) : (
          <>
            <div className="mb-5 inline-flex flex-wrap gap-1.5 rounded-[22px] bg-white/8 p-1.5" role="group" aria-label={t('season.episodes')}>
              {seasons.map((season) => (
                <button
                  key={season.season}
                  type="button"
                  onClick={() => setActiveSeason(season.season)}
                  aria-current={season.season === current}
                  className={`flex h-9 shrink-0 items-center gap-2 rounded-full px-4 text-[14px] transition-colors ${
                    season.season === current ? 'bg-white font-semibold text-ink' : 'font-medium text-white/75 hover:bg-white/10 hover:text-tx'
                  }`}
                >
                  {t('season.label', { n: season.season })}
                  <span className={`text-[12px] font-medium tabular-nums ${season.season === current ? 'text-ink/55' : 'text-white/45'}`}>
                    {season.episodes.length}
                  </span>
                </button>
              ))}
            </div>

            <ul className="flex flex-col gap-2">
              {episodes.map((episode, index) => {
                const ratio = watched.get(`series:${episode.id}`) ?? 0
                return (
                  <li key={episode.id}>
                    <button
                      type="button"
                      onClick={() => onPlayEpisodes(queue, index, source)}
                      className="flex w-full items-center gap-4 rounded-[var(--radius-card)] bg-surf p-3 text-left transition-colors hover:bg-surf2"
                    >
                      <div className="relative w-[148px] shrink-0">
                        <Art
                          src={episode.still}
                          alt={episode.title}
                          shape="still"
                          className="rounded-[12px]"
                        />
                        <span className="pointer-events-none absolute inset-0 z-3 grid place-items-center">
                          <span className="grid h-9 w-9 place-items-center rounded-full border border-white/65 bg-ink/50 backdrop-blur-sm">
                            <svg width="12" height="12" viewBox="0 0 24 24" fill="#fff" aria-hidden="true"><path d="M8 5v14l11-7z" /></svg>
                          </span>
                        </span>
                        {ratio > 0 ? (
                          <span className="absolute inset-x-1.5 bottom-1.5 z-4 h-[3px] overflow-hidden rounded-full bg-black/55">
                            <i className="block h-full bg-white" style={{ width: `${Math.min(100, Math.round(ratio * 100))}%` }} />
                          </span>
                        ) : null}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-baseline gap-2">
                          <span className="text-[13px] font-semibold text-tx3 tabular-nums">{t('season.episodeShort', { n: episode.num })}</span>
                          <h3 className="truncate text-[16px] font-semibold">{episode.title || t('season.episode', { n: episode.num })}</h3>
                          {ratio > 0.95 ? (
                            <span className="flex items-center gap-1 text-[12px] font-semibold text-score">
                              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" aria-hidden="true">
                                <path d="m5 13 4 4L19 7" />
                              </svg>
                              {t('episode.watched')}
                            </span>
                          ) : null}
                        </div>
                        <div className="mt-1 text-[13px] font-medium text-tx3">
                          {ratio > 0 && ratio < 0.95 ? t('season.resumeNote') : t('season.playable', { season: current })}
                        </div>
                      </div>
                    </button>
                  </li>
                )
              })}
            </ul>
          </>
        )}
      </section>
    </main>
  )
}
