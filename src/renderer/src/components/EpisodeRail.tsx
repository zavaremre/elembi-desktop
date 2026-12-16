import { NoticeCard } from './NoticeCard'
import { Row } from './Row'
import { useT } from '@/i18n'

export interface RailEpisode {
  key: string
  /** "E1 · 59 min" */
  code: string
  title: string
  note: string
  /** How much was watched, 0 to 1. */
  share: number
  watched: boolean
  /** Null when the provider does not carry this episode. */
  onPlay: (() => void) | null
}

interface EpisodeRailProps {
  seasons: { number: number; label: string }[]
  active: number
  onSeason: (season: number) => void
  episodes: RailEpisode[]
  loading?: boolean
  error?: string | null
  /** Said where the row would be when the season has nothing to list. */
  empty?: string
}

/**
 * "Episodes" as the TV's series page has it (apps/tv-android detail/SeriesScreen.kt, EpisodeRow.kt): the
 * heading with the seasons as tabs beside it, then the chosen season's episodes as a row of 360 x 220
 * cards: number and length, TMDB's name, two lines of its overview, and how far it was watched.
 */
export function EpisodeRail({ seasons, active, onSeason, episodes, loading, error, empty }: EpisodeRailProps): React.JSX.Element {
  const t = useT()
  return (
    <section className="pt-[calc(var(--u)*40)]">
      <div className="flex items-center gap-[calc(var(--u)*24)] px-[var(--pad)]">
        <h2 className="section-title">{t('season.episodes')}</h2>
        {seasons.length > 1 ? (
          <div role="group" aria-label={t('season.episodes')} className="flex flex-wrap gap-[calc(var(--u)*6)] rounded-full bg-white/10 p-[calc(var(--u)*5)]">
            {seasons.map((season) => (
              <button
                key={season.number}
                type="button"
                aria-current={season.number === active}
                onClick={() => onSeason(season.number)}
                className={`rounded-full px-[calc(var(--u)*20)] py-[calc(var(--u)*9)] text-[max(13px,calc(var(--u)*18))] transition-colors duration-150 hover:bg-white hover:font-semibold hover:text-ink ${
                  season.number === active ? 'bg-white/18 font-semibold text-tx' : 'font-medium text-white/70'
                }`}
              >
                {season.label}
              </button>
            ))}
          </div>
        ) : null}
      </div>

      <div className="pt-[calc(var(--u)*12)] [&>section]:pb-0 [&>section>div:first-child]:hidden">
        {error ? (
          <div className="max-w-[min(560px,100%)] px-[var(--pad)] py-[calc(var(--u)*16)]">
            <NoticeCard icon="alert" title={t('season.errorTitle')} message={error} />
          </div>
        ) : episodes.length === 0 && !loading ? (
          <p className="px-[var(--pad)] py-[calc(var(--u)*16)] text-[max(13px,calc(var(--u)*18))] font-medium text-white/55">{empty ?? t('season.none')}</p>
        ) : (
          <Row title={t('season.episodes')} loading={loading} skeleton="still">
            {episodes.map((episode) => (
              <button
                key={episode.key}
                type="button"
                disabled={!episode.onPlay}
                onClick={episode.onPlay ?? undefined}
                aria-label={[episode.code, episode.title, episode.watched ? t('episode.watched') : null].filter(Boolean).join(', ')}
                className="group/episode flex h-[max(160px,calc(var(--u)*220))] w-[max(260px,calc(var(--u)*360))] flex-none flex-col rounded-[var(--radius-card)] bg-surf px-[calc(var(--u)*24)] py-[calc(var(--u)*22)] text-left transition-[transform,background-color,box-shadow] duration-150 enabled:hover:scale-[1.035] enabled:hover:bg-surf2 enabled:hover:shadow-[0_0_0_calc(var(--u)*4)_#fff] disabled:opacity-50"
              >
                <span className="flex items-center gap-[calc(var(--u)*10)]">
                  <span className="min-w-0 flex-1 truncate text-[max(12px,calc(var(--u)*16))] font-semibold text-white/55">{episode.code}</span>
                  {episode.watched ? <span className="text-[max(11px,calc(var(--u)*14))] font-semibold text-score">{t('episode.watched')}</span> : null}
                </span>
                <span className="mt-[calc(var(--u)*14)] truncate text-[max(15px,calc(var(--u)*22))] font-semibold">{episode.title}</span>
                <span className="mt-[calc(var(--u)*8)] line-clamp-2 text-[max(12px,calc(var(--u)*16))] leading-[1.2] font-medium text-white/55">{episode.note}</span>
                <span className="flex-1" />
                <span className={`flex h-[max(3px,calc(var(--u)*4))] overflow-hidden rounded-full bg-white/10 ${episode.share > 0 ? '' : 'invisible'}`}>
                  <span className="rounded-full bg-white/45 group-hover/episode:bg-live" style={{ width: `${Math.round(episode.share * 100)}%` }} />
                </span>
              </button>
            ))}
          </Row>
        )}
      </div>
    </section>
  )
}
