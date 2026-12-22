import { MatchCard, type MatchCardLayout } from './MatchCard'
import { SeeAllLink } from './SeeAllLink'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { useT } from '@/i18n'
import type { Match } from '@shared/types'

interface LiveMatchesPanelProps {
  matches: Match[]
  /** The guide is not read yet: the panel's place is held so the hero does not change width twice. */
  loading: boolean
  badges: Map<string, string>
  onPlay: (match: Match) => void
  onSeeAll: () => void
}

const PANEL_MATCHES = 3
/* A low, wide window: the top block is not tall enough for three cards there, so two share it. */
const LOW_WINDOW = '(min-aspect-ratio: 22/10) and (max-height: 870px)'
const LAYOUTS: MatchCardLayout[] = ['stacked', 'across', 'lines']

/**
 * "Şu an canlı maçlar" beside the hero ("02 · Vitrin"): up to three of the matches on now, one under the other and
 * as tall together as the hero. One or two take the same height with the sides face to face, so a card is never
 * stretched around two short lines. The rest are a click away on the Sport page.
 */
export function LiveMatchesPanel({ matches, loading, badges, onPlay, onSeeAll }: LiveMatchesPanelProps): React.JSX.Element {
  const t = useT()
  const isLow = useMediaQuery(LOW_WINDOW)
  const limit = isLow ? PANEL_MATCHES - 1 : PANEL_MATCHES
  const shown = matches.slice(0, limit)
  const layout = LAYOUTS[shown.length - 1] ?? 'lines'

  return (
    <section aria-labelledby="live-matches-title" aria-busy={loading} className="flex h-full min-w-0 flex-col">
      <div className="flex h-[max(40px,calc(var(--u)*58.67))] flex-none items-center gap-[calc(var(--u)*24)]">
        <div className="flex min-w-0 flex-1 items-baseline gap-[calc(var(--u)*16)]">
          <h2 id="live-matches-title" className="section-title min-w-0 truncate">
            {t('home.liveMatches')}
          </h2>
          {loading ? null : <span className="section-meta flex-none">{t('home.liveMatches.count', { n: matches.length })}</span>}
        </div>
        {loading ? null : <SeeAllLink title={t('home.liveMatches')} onClick={onSeeAll} />}
      </div>
      <div className="grid min-h-0 flex-1 auto-rows-[minmax(0,1fr)] gap-[max(10px,calc(var(--u)*18.67))]">
        {loading
          ? Array.from({ length: limit }, (_, i) => <div key={`skeleton-${i}`} className="rounded-[var(--radius-card)] bg-surf opacity-60" />)
          : shown.map((match) => (
              <MatchCard
                key={`${match.channelId}-${match.start}-${match.home}`}
                match={match}
                badges={badges}
                layout={layout}
                onPlay={() => onPlay(match)}
              />
            ))}
      </div>
    </section>
  )
}
