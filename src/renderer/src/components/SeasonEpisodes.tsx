import { useState } from 'react'
import { useT } from '@/i18n'
import { Art } from './Art'
import { NoticeCard } from './NoticeCard'
import { useSeasonEpisodes } from '@/hooks/useSeasonEpisodes'
import { episodeKey, fetchSeasonEpisodes, toEpisodeTarget, type EpisodeTarget, type PlayableEpisode } from '@/lib/episodes'
import type { EpisodeSource } from '@/hooks/usePlayback'
import { dur, score } from '@/lib/fmt'
import { backdrop, poster } from '@/lib/img'
import type { Progress, SeasonSummary } from '@shared/types'

interface SeasonEpisodesProps {
  tvId: number
  showTitle: string
  seasons: SeasonSummary[]
  /** Xtream series id when the title was matched in the provider catalogue. */
  providerSeriesId: number | null
  imdbId?: string | null
  progress: Progress[]
  onPlayEpisodes: (episodes: EpisodeTarget[], index: number, source: EpisodeSource) => void
}

/** Season picker plus the episode list, merged from TMDB and the provider. */
export function SeasonEpisodes({
  tvId,
  showTitle,
  seasons,
  providerSeriesId,
  imdbId,
  progress,
  onPlayEpisodes
}: SeasonEpisodesProps): React.JSX.Element {
  const t = useT()
  const [active, setActive] = useState(seasons[0]?.number ?? 1)
  const view = useSeasonEpisodes(tvId, active, providerSeriesId)

  const watched = new Map(progress.map((row) => [row.key, row.duration > 0 ? row.position / row.duration : 0]))

  /** Only playable episodes go into the queue, so auto-advance never stalls. */
  const playable = (view.data?.episodes ?? []).filter((episode) => Boolean(episode.url))
  const queue = playable.map((episode) => toEpisodeTarget({ tvId, showTitle, season: active, imdbId }, episode, t))

  /** Lets the player browse other seasons without duplicating the merge logic. */
  const source: EpisodeSource = {
    seasons: seasons.map((season) => ({ number: season.number, label: season.name, count: season.episodes })),
    activeSeason: active,
    load: async (season) => {
      const loaded = await fetchSeasonEpisodes(tvId, season, providerSeriesId)
      return loaded.episodes
        .filter((episode) => Boolean(episode.url))
        .map((episode) => toEpisodeTarget({ tvId, showTitle, season, imdbId }, episode, t))
    }
  }

  const play = (episode: PlayableEpisode): void => {
    const index = playable.findIndex((candidate) => candidate.number === episode.number)
    if (index < 0) return
    onPlayEpisodes(queue, index, source)
  }

  return (
    <section className="shell px-[var(--pad)]">
      <div className="flex flex-wrap items-center gap-3 pb-4">
        <h2 className="section-title">{t('season.episodes')}</h2>
        <span className="text-[13px] font-medium text-tx3">
          {t('season.countSeasons', { n: seasons.length })}
          {view.data ? ` ${t('season.count', { n: view.data.episodes.length })}` : ''}
          {view.data && providerSeriesId !== null
            ? ` ${t('season.providerCount', { n: view.data.providerCount })}`
            : ''}
        </span>
      </div>

      {/* Wraps instead of scrolling: a hidden scrollbar on a rail a mouse cannot
          push sideways left these unreachable on Linux and Windows. */}
      <div className="mb-5 inline-flex flex-wrap gap-1.5 rounded-[22px] bg-white/8 p-1.5" role="group" aria-label={t('season.episodes')}>
        {seasons.map((season) => (
          <button
            key={season.number}
            type="button"
            onClick={() => setActive(season.number)}
            aria-current={season.number === active}
            className={`flex h-9 shrink-0 items-center gap-2 rounded-full px-4 text-[14px] transition-colors ${
              season.number === active ? 'bg-white font-semibold text-ink' : 'font-medium text-white/75 hover:bg-white/10 hover:text-tx'
            }`}
          >
            {season.name}
            <span className={`text-[12px] font-medium tabular-nums ${season.number === active ? 'text-ink/55' : 'text-white/45'}`}>{season.episodes}</span>
          </button>
        ))}
      </div>

      {view.error ? (
        <div className="max-w-[560px]">
          <NoticeCard icon="alert" title={t('season.errorTitle')} message={view.error} />
        </div>
      ) : view.loading ? (
        <p className="text-[14px] font-medium text-tx3">{t('season.loading')}</p>
      ) : !view.data || view.data.episodes.length === 0 ? (
        <p className="text-[14px] font-medium text-tx3">{t('season.none')}</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {view.data.episodes.map((episode) => {
            const canPlay = Boolean(episode.url)
            const ratio = watched.get(`series:${episode.providerId ?? episodeKey(tvId, active, episode.number)}`) ?? 0
            return (
              <li key={episode.number}>
                <div
                  className={`flex gap-4 rounded-[var(--radius-card)] bg-surf p-3 transition-colors hover:bg-surf2 ${canPlay ? '' : 'opacity-60'}`}
                >
                  <div className="relative w-[164px] shrink-0">
                    <Art
                      src={backdrop(episode.still, 'w300') ?? episode.providerStill}
                      alt={episode.name}
                      shape="still"
                      className="rounded-[12px]"
                    />
                    {canPlay ? (
                      <span className="pointer-events-none absolute inset-0 z-3 grid place-items-center">
                        <span className="grid h-9 w-9 place-items-center rounded-full border border-white/65 bg-ink/50 backdrop-blur-sm">
                          <svg width="12" height="12" viewBox="0 0 24 24" fill="#fff" aria-hidden="true"><path d="M8 5v14l11-7z" /></svg>
                        </span>
                      </span>
                    ) : null}
                    {ratio > 0 ? (
                      <span className="absolute inset-x-1.5 bottom-1.5 z-4 h-[3px] overflow-hidden rounded-full bg-black/55">
                        <i className="block h-full bg-white" style={{ width: `${Math.min(100, Math.round(ratio * 100))}%` }} />
                      </span>
                    ) : null}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline gap-2">
                      <span className="text-[13px] font-semibold text-tx3 tabular-nums">{t('season.episodeShort', { n: episode.number })}</span>
                      <h3 className="truncate text-[16px] font-semibold">{episode.name}</h3>
                      {episode.rating > 0 ? <span className="text-[12.5px] font-medium text-tx2">★ {score(episode.rating, t)}</span> : null}
                      <span className="text-[12.5px] font-medium text-tx3">
                        {[episode.air, dur(episode.runtime, t)].filter(Boolean).join(' · ')}
                      </span>
                      {ratio > 0.95 ? (
                        <span className="flex items-center gap-1 text-[12px] font-semibold text-score">
                          <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" aria-hidden="true">
                            <path d="m5 13 4 4L19 7" />
                          </svg>
                          {t('episode.watched')}
                        </span>
                      ) : null}
                    </div>
                    {episode.overview ? (
                      <p className="mt-1.5 line-clamp-2 max-w-[80ch] text-[14px] leading-[1.5] text-tx2">{episode.overview}</p>
                    ) : null}
                  </div>

                  <div className="flex shrink-0 items-center">
                    {canPlay ? (
                      <button
                        type="button"
                        onClick={() => play(episode)}
                        className="btn-primary h-10 px-4 text-[14px]"
                      >
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7z" /></svg>
                        {ratio > 0 && ratio < 0.95 ? t('common.resume') : t('common.play')}
                      </button>
                    ) : (
                      <span className="text-[12.5px] font-medium text-tx3">{t('season.notInProvider')}</span>
                    )}
                  </div>
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
