import type { CSSProperties, ReactNode } from 'react'
import { useT } from '@/i18n'
import { EpisodeLine } from './EpisodeLine'
import { EpisodesPending } from './EpisodesPending'
import { SeasonHead, type CopyChoice, type SeasonChoice } from './SeasonHead'
import { useEpisodeList } from '@/hooks/useEpisodeList'
import { hasNumberColumn, hasStillColumn, type EpisodeLineView } from '@/lib/episodeLine'

interface EpisodePanelProps {
  seasons: readonly SeasonChoice[]
  active: number
  onSeason: (season: number) => void
  copies?: CopyChoice | null
  episodes: readonly EpisodeLineView[]
  /** The episode the viewer is on, when it is in the season shown. */
  currentKey?: string | null
  isLoading: boolean
  error?: string | null
  onRetry?: () => void
  /** Said when there are no episodes to list. */
  empty: string
  /** The white button that carries on, or why there is none. */
  footer: ReactNode
}

/** The panel beside a series' picture: the season, its episodes in a list of its own, and where Play goes on. */
export function EpisodePanel({
  seasons,
  active,
  onSeason,
  copies = null,
  episodes,
  currentKey = null,
  isLoading,
  error = null,
  onRetry,
  empty,
  footer
}: EpisodePanelProps): React.JSX.Element {
  const t = useT()
  const hasRows = !isLoading && !error && episodes.length > 0
  const hasStills = hasStillColumn(episodes)
  const { listRef, handleKeyDown } = useEpisodeList(active, currentKey, hasRows, hasStills)
  const digits = String(Math.max(0, ...episodes.map((episode) => episode.number))).length
  const hasNumber = hasNumberColumn(episodes)
  const label = seasons.find((season) => season.number === active)?.label

  return (
    <section aria-label={t('season.episodes')} aria-busy={isLoading} className="title-panel">
      <SeasonHead seasons={seasons} active={active} onSeason={onSeason} copies={copies} isLoading={isLoading} />
      {hasRows ? (
        <ul
          ref={listRef}
          onKeyDown={handleKeyDown}
          aria-label={label ? t('season.listOf', { name: label }) : undefined}
          className="title-episodes scroll-list"
          style={{ '--title-digits': digits } as CSSProperties}
        >
          {episodes.map((episode) => (
            <li key={episode.key}>
              <EpisodeLine episode={episode} hasNumber={hasNumber} hasStill={hasStills} isCurrent={episode.key === currentKey} />
            </li>
          ))}
        </ul>
      ) : isLoading ? (
        <EpisodesPending />
      ) : (
        <div role={error ? 'alert' : undefined} className="flex min-h-0 flex-1 flex-col items-center justify-center px-[calc(var(--u)*24)] text-center">
          <p className="text-16 font-bold">{error ? t('season.errorTitle') : empty}</p>
          {error ? <p className="mt-2 text-14 font-medium text-pretty text-tx2">{error}</p> : null}
          {error && onRetry ? (
            <button type="button" onClick={onRetry} className="btn-glass mt-[calc(var(--u)*24)] text-14 font-bold">
              {t('common.retry')}
            </button>
          ) : null}
        </div>
      )}
      {footer}
    </section>
  )
}
