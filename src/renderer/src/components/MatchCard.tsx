import { TeamCrest } from './TeamCrest'
import { useCompetitionLabel } from '@/hooks/useCompetitionLabel'
import { useT, type Translate } from '@/i18n'
import { minuteOf } from '@/lib/matchClock'
import type { Match } from '@shared/types'

/**
 * How the two sides stand: a line each with the score at the end (three in the panel, or in a rail), or face to
 * face with the score between them where a card has the height for it: across when two share the panel, one
 * above the other when a match has it to itself.
 */
export type MatchCardLayout = 'lines' | 'across' | 'stacked'

interface MatchCardProps {
  match: Match
  badges: Map<string, string>
  layout?: MatchCardLayout
  onPlay: () => void
}

interface Side {
  name: string
  badge: string | null
  goals: string | null
  /** Behind in the score: drawn a step quieter. */
  behind: boolean
}

/** Where the game is: the minute played, half-time, not begun yet, or only that it is on when the feed does not tell. */
function stateText({ clock }: Match, t: Translate): string {
  if (clock === 'halftime') return t('match.halftime')
  if (clock === 'awaited') return t('match.awaited')
  const minute = minuteOf(clock)
  return minute ? `${minute}'` : t('match.live')
}

function sidesOf(match: Match, badges: Map<string, string>): [Side, Side] {
  const home = Number(match.score?.home)
  const away = Number(match.score?.away)
  return [
    { name: match.home, badge: match.homeLogo ?? badges.get(match.home) ?? null, goals: match.score?.home ?? null, behind: home < away },
    { name: match.away, badge: match.awayLogo ?? badges.get(match.away) ?? null, goals: match.score?.away ?? null, behind: away < home }
  ]
}

function Line({ side }: { side: Side }): React.JSX.Element {
  return (
    <span className={`flex min-w-0 items-center gap-[calc(var(--u)*13.33)] text-[max(13.5px,calc(var(--u)*20))] leading-[1.6] font-medium ${side.behind ? 'text-tx2' : ''}`}>
      <TeamCrest name={side.name} badge={side.badge} letters={2} className="h-[max(20px,calc(var(--u)*32))] w-[max(20px,calc(var(--u)*32))]" />
      <span className="min-w-0 flex-1 truncate">{side.name}</span>
      {side.goals !== null ? (
        <span className={`text-[max(15px,calc(var(--u)*22.67))] leading-none font-semibold tabular-nums ${side.behind ? 'text-white/55' : ''}`}>{side.goals}</span>
      ) : null}
    </span>
  )
}

function Facing({ sides, stacked }: { sides: [Side, Side]; stacked: boolean }): React.JSX.Element {
  const [home, away] = sides
  const crest = stacked ? 'h-[calc(var(--u)*117.33)] w-[calc(var(--u)*117.33)]' : 'h-[calc(var(--u)*85.33)] w-[calc(var(--u)*85.33)]'
  const team = (side: Side): React.JSX.Element => (
    <span className="flex min-w-0 flex-1 flex-col items-center gap-[calc(var(--u)*13.33)]">
      <TeamCrest name={side.name} badge={side.badge} letters={3} className={crest} />
      <span className={`line-clamp-2 max-w-full text-center text-[max(13.5px,calc(var(--u)*20))] leading-[1.35] font-medium ${side.behind ? 'text-tx2' : ''}`}>{side.name}</span>
    </span>
  )
  return (
    <span className={`flex min-w-0 flex-1 items-center justify-center ${stacked ? 'flex-col gap-[calc(var(--u)*32)] [&>*]:flex-none' : 'gap-[calc(var(--u)*13.33)]'}`}>
      {team(home)}
      <span className="flex flex-none items-center gap-[0.3em] text-[max(26px,calc(var(--u)*45.33))] leading-none font-semibold tabular-nums">
        <span className={home.behind ? 'text-white/55' : ''}>{home.goals}</span>
        <span className="text-white/40">–</span>
        <span className={away.behind ? 'text-white/55' : ''}>{away.goals}</span>
      </span>
      {team(away)}
    </span>
  )
}

/**
 * A match on now, as on the home board "02 · Vitrin": the league and where the game is with the live dot on top, the two
 * sides with their crests and the score, and at the foot the channel, with how many others show the same game.
 * It fills the box it is put in; the panel beside the hero or the rail under it gives the size.
 */
export function MatchCard({ match, badges, layout = 'lines', onPlay }: MatchCardProps): React.JSX.Element {
  const t = useT()
  const competition = useCompetitionLabel()(match)
  const state = stateText(match, t)
  const isAwaited = match.clock === 'awaited'
  const others = match.alternatives?.length ?? 0
  const sides = sidesOf(match, badges)
  const result = match.score ? `${match.home} ${match.score.home} – ${match.score.away} ${match.away}` : `${match.home} – ${match.away}`

  return (
    <button
      type="button"
      onClick={onPlay}
      aria-label={[result, competition, state, match.channelName].join(', ')}
      className="flex h-full w-full min-w-0 flex-col justify-between gap-[calc(var(--u)*8)] rounded-[var(--radius-card)] bg-surf px-[max(14px,calc(var(--u)*26.67))] py-[max(11px,calc(var(--u)*18.67))] text-left transition-colors duration-150 hover:bg-surf2"
    >
      <span className="flex items-center gap-3 text-[max(12px,calc(var(--u)*17.33))] leading-[1.4] font-medium">
        <span className="min-w-0 flex-1 truncate text-white/55">{competition}</span>
        <span className={`flex flex-none items-center gap-[calc(var(--u)*8)] tabular-nums ${isAwaited ? 'text-tx2' : 'text-rec'}`}>
          {isAwaited ? null : <i aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-live" />}
          {state}
        </span>
      </span>
      {layout === 'lines' ? (
        <span className="flex flex-col gap-[calc(var(--u)*8)]">
          <Line side={sides[0]} />
          <Line side={sides[1]} />
        </span>
      ) : (
        <Facing sides={sides} stacked={layout === 'stacked'} />
      )}
      <span className="flex items-center gap-3 text-[max(12px,calc(var(--u)*17.33))] leading-[1.4] font-medium text-white/55">
        <span className="min-w-0 flex-1 truncate">{match.channelName}</span>
        {others > 0 ? <span className="flex-none tabular-nums">{t('sport.moreChannels', { n: others })}</span> : null}
      </span>
    </button>
  )
}
