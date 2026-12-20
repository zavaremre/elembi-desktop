import { Chip } from './Chip'
import { ChipScroller } from './ChipScroller'
import { EpisodeRow, type ListEpisode } from './EpisodeRow'
import { NoticeCard } from './NoticeCard'
import { useT } from '@/i18n'
import { useViewportUnit } from '@/hooks/useViewportUnit'
import { useWindowedList } from '@/hooks/useWindowedList'
import { episodeRowSize } from '@/lib/episodeRows'

/** Rows held while the season is read. */
const SKELETON_ROWS = 3

interface EpisodeListProps {
  seasons: { number: number; label: string }[]
  active: number
  onSeason: (season: number) => void
  episodes: ListEpisode[]
  /** The series' name, for the typographic still of an episode without a picture. */
  seriesTitle: string
  loading?: boolean
  /** TMDB's season (its stills) is still on the way. */
  stillsPending?: boolean
  error?: string | null
  /** Said where the list would be when the season has nothing to list. */
  empty?: string
}

/**
 * "Episodes" on a series page: the heading with the seasons beside it as one row of chips that scrolls sideways
 * (ChipScroller, the chosen season brought into sight), then the chosen season's episodes one under another as the
 * phones list them (EpisodeRow). Every row is one height, so only those near the window are drawn: a provider's daily
 * series can carry a few hundred episodes in a season. Choosing a season or scrolling asks nothing of the panel; the
 * seasons came in the page's one get_series_info.
 */
export function EpisodeList({ seasons, active, onSeason, episodes, seriesTitle, loading, stillsPending, error, empty }: EpisodeListProps): React.JSX.Element {
  const t = useT()
  const size = episodeRowSize(useViewportUnit())
  const { listRef, offsets, range } = useWindowedList(episodes.map(() => size.slot))

  return (
    <section className="pt-[calc(var(--u)*40)]">
      <div className="flex items-center gap-[calc(var(--u)*24)] px-[var(--pad)]">
        <h2 className="section-title flex-none">{t('season.episodes')}</h2>
        {seasons.length > 1 ? (
          <ChipScroller label={t('season.picker')} reveal={active}>
            {seasons.map((season) => (
              <Chip key={season.number} label={season.label} spoken={season.label} pressed={season.number === active} onPress={() => onSeason(season.number)} />
            ))}
          </ChipScroller>
        ) : null}
      </div>

      <div className="px-[var(--pad)] pt-[calc(var(--u)*16)]">
        {error ? (
          <div className="py-[calc(var(--u)*16)]">
            <NoticeCard layout="stacked" icon="alert" title={t('season.errorTitle')} message={error} />
          </div>
        ) : episodes.length === 0 && !loading ? (
          <p className="py-[calc(var(--u)*16)] text-[max(13px,calc(var(--u)*18))] font-medium text-white/55">{empty ?? t('season.none')}</p>
        ) : episodes.length === 0 ? (
          <div aria-busy="true" aria-label={t('season.loading')} style={{ marginInline: -size.pad }}>
            {Array.from({ length: SKELETON_ROWS }, (_, index) => (
              <div key={index} className="flex items-center gap-[max(14px,calc(var(--u)*28))]" style={{ height: size.slot, padding: size.pad }}>
                <span className="flex-none rounded-[calc(var(--u)*16)] bg-surf motion-safe:animate-pulse" style={{ width: size.stillWidth, height: size.stillHeight }} />
                <span className="flex flex-1 flex-col gap-[calc(var(--u)*12)]">
                  <span className="h-[max(10px,calc(var(--u)*14))] w-[20%] rounded-full bg-surf motion-safe:animate-pulse" />
                  <span className="h-[max(14px,calc(var(--u)*20))] w-[45%] rounded-full bg-surf motion-safe:animate-pulse" />
                  <span className="h-[max(10px,calc(var(--u)*14))] w-[70%] rounded-full bg-surf motion-safe:animate-pulse" />
                </span>
              </div>
            ))}
          </div>
        ) : (
          /* Out by the rows' own padding, so the stills line up with the heading and the page's gutter. */
          <div ref={listRef} role="list" className="relative" style={{ height: offsets.at(-1) ?? 0, marginInline: -size.pad }}>
            {episodes.slice(range[0], range[1]).map((episode, index) => (
              <div
                key={episode.key}
                role="listitem"
                aria-setsize={episodes.length}
                aria-posinset={range[0] + index + 1}
                className="absolute inset-x-0"
                style={{ top: offsets[range[0] + index] ?? 0, height: size.height }}
              >
                <EpisodeRow episode={episode} seriesTitle={seriesTitle} size={size} stillPending={stillsPending} />
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  )
}
