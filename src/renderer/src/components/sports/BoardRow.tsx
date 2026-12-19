import { useT, type Translate } from '@/i18n'
import { ChannelLogo } from '@/components/ChannelLogo'
import { shortChannelName } from '@/lib/channels'
import { clock } from '@/lib/fmt'
import { airedOf, type BoardEntry } from '@/lib/sportBoard'
import type { Match } from '@shared/types'
import { TeamCrest } from './TeamCrest'

interface BoardRowProps {
  entry: BoardEntry
  badges: Map<string, string>
  now: number
  reminded: boolean
  /** Half the list's width (two columns): tighter gaps and a narrower channel column. */
  compact?: boolean
  /** The game's competition, shown over the sides when the heading above names only the hour. */
  league?: string | null
  onRemind: (match: Match) => void
  onPlay: (match: Match, channelId: number) => void
  /** Opens the list of every channel the match is on, under the button pressed. */
  onChannels: (match: Match, anchor: HTMLElement) => void
}

/** The row's left column: the minute (or LIVE) in red while on, else the kick-off. */
function timeOf(entry: BoardEntry, t: Translate): string {
  if (!entry.live) return clock(entry.start)
  const { match } = entry
  if (match.clock === 'halftime') return t('match.halfTime')
  if (match.clock) return `${match.clock.minute}${match.clock.added ? '+' : ''}'`
  return t('match.live')
}

/** A replay's note under its sides: "TEKRAR · Canlısı dün 22:45", or null for a game itself. */
function replayNote(match: Match, t: Translate): string | null {
  if (match.tag !== 'replay' && match.tag !== 'highlights') return null
  const aired = airedOf(match)
  const when = aired ? t(aired.earlierDay ? 'sport.replays.airedYesterday' : 'sport.replays.aired', { time: clock(aired.at) }) : null
  return [t(match.tag === 'replay' ? 'match.replay' : 'match.highlights'), when].filter(Boolean).join(' · ')
}

/**
 * One game of the day as a row of the Sport list: time, the two sides with their crests and the score,
 * and on the right its first channel to open, the others a press away, and the reminder.
 */
export function BoardRow({ entry, badges, now, reminded, compact = false, league = null, onRemind, onPlay, onChannels }: BoardRowProps): React.JSX.Element {
  const t = useT()
  const { match } = entry
  const sides = { home: match.home, away: match.away, score: match.score ?? null, homeLogo: match.homeLogo ?? null, awayLogo: match.awayLogo ?? null }
  const time = timeOf(entry, t)
  const note = replayNote(match, t)
  const spokenSides = [`${sides.home} – ${sides.away}`, note].filter(Boolean).join(', ')

  return (
    <div
      className={`flex h-full items-center rounded-[calc(var(--u)*18)] bg-surf ${
        compact ? 'gap-[calc(var(--u)*14)] px-[calc(var(--u)*18)]' : 'gap-[calc(var(--u)*24)] px-[calc(var(--u)*24)]'
      }`}
    >
      <span
        className={`w-[max(52px,calc(var(--u)*76))] flex-none text-[max(13px,calc(var(--u)*19))] font-bold tabular-nums ${entry.live ? 'text-rec' : 'text-white/55'}`}
      >
        {time}
      </span>

      <span className="flex min-w-0 flex-1 flex-col justify-center gap-[calc(var(--u)*4)]">
        {league ? <span className="truncate text-center text-[max(11px,calc(var(--u)*14))] font-semibold text-white/55">{league}</span> : null}
        <span className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-[calc(var(--u)*16)] text-[max(14px,calc(var(--u)*20))] font-semibold">
          <span className="flex min-w-0 items-center justify-end gap-[calc(var(--u)*12)]">
            <span className="truncate">{sides.home}</span>
            <TeamCrest name={sides.home} badge={sides.homeLogo ?? badges.get(sides.home)} />
          </span>
          <span className={`min-w-[calc(var(--u)*56)] text-center tabular-nums ${sides.score ? 'font-bold' : 'text-white/40'}`}>
            {sides.score ? `${sides.score.home} – ${sides.score.away}` : '–'}
          </span>
          <span className="flex min-w-0 items-center gap-[calc(var(--u)*12)]">
            <TeamCrest name={sides.away} badge={sides.awayLogo ?? badges.get(sides.away)} />
            <span className="truncate">{sides.away}</span>
          </span>
        </span>
        {note ? <span className="truncate text-center text-[max(11px,calc(var(--u)*14))] font-semibold text-white/55">{note}</span> : null}
      </span>

      {/* Half width: the actions take what the channel's name needs (up to under half the row), the sides give way. */}
      <span
        className={`flex flex-none items-center justify-end ${
          compact ? 'max-w-[46%] gap-[calc(var(--u)*8)]' : 'w-[clamp(200px,32%,calc(var(--u)*560))] gap-[calc(var(--u)*10)]'
        }`}
      >
        <PlayableActions
          match={match}
          spokenSides={spokenSides}
          upcoming={entry.start > now}
          reminded={reminded}
          compact={compact}
          onRemind={onRemind}
          onPlay={onPlay}
          onChannels={onChannels}
        />
      </span>
    </div>
  )
}

interface PlayableActionsProps {
  match: Match
  spokenSides: string
  upcoming: boolean
  reminded: boolean
  /** Little room: the channel's logo and short name, and "+N" alone. */
  compact: boolean
  onRemind: (match: Match) => void
  onPlay: (match: Match, channelId: number) => void
  onChannels: (match: Match, anchor: HTMLElement) => void
}

/** The first channel on its light plate (as the TV's cards), "+N" for the others, and the reminder. */
function PlayableActions({ match, spokenSides, upcoming, reminded, compact, onRemind, onPlay, onChannels }: PlayableActionsProps): React.JSX.Element {
  const t = useT()
  const others = match.alternatives?.length ?? 0
  const channel = compact ? shortChannelName(match.channelName) : match.channelName
  return (
    <>
      {upcoming ? (
        <button
          type="button"
          onClick={() => onRemind(match)}
          aria-pressed={reminded}
          aria-label={`${t(reminded ? 'match.reminded' : 'match.remind')}, ${spokenSides}`}
          title={t(reminded ? 'match.reminded' : 'match.remind')}
          className={`grid h-[max(32px,calc(var(--u)*44))] w-[max(32px,calc(var(--u)*44))] flex-none place-items-center rounded-full transition-colors duration-150 ${
            reminded ? 'bg-white text-ink' : 'bg-white/10 text-tx hover:bg-white hover:text-ink'
          }`}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <path d="M18 8a6 6 0 1 0-12 0c0 7-3 8-3 8h18s-3-1-3-8" />
            <path d="M13.7 21a2 2 0 0 1-3.4 0" />
          </svg>
        </button>
      ) : null}
      <button
        type="button"
        onClick={() => onPlay(match, match.channelId)}
        aria-label={`${t('sport.playOn', { channel: match.channelName })}, ${spokenSides}`}
        title={match.channelName}
        className="plate flex h-[max(32px,calc(var(--u)*44))] min-w-0 items-center gap-[calc(var(--u)*8)] rounded-full px-[calc(var(--u)*16)] text-[max(12px,calc(var(--u)*16))] font-bold transition-transform duration-150 hover:scale-[1.04] motion-reduce:hover:scale-100"
      >
        {compact && match.channelLogo ? (
          <span aria-hidden="true" className="relative grid h-[max(20px,calc(var(--u)*28))] w-[max(28px,calc(var(--u)*40))] flex-none place-items-center">
            <ChannelLogo name={match.channelName} logo={match.channelLogo} size={10} />
          </span>
        ) : (
          <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className="flex-none">
            <path d="M7 4.5v15l12-7.5z" />
          </svg>
        )}
        <span className="truncate">{channel}</span>
      </button>
      {others > 0 ? (
        <button
          type="button"
          aria-haspopup="menu"
          aria-label={t('sport.channelsOf', { home: match.home, away: match.away })}
          onClick={(event) => onChannels(match, event.currentTarget)}
          className="h-[max(32px,calc(var(--u)*44))] flex-none rounded-full bg-white/10 px-[calc(var(--u)*14)] text-[max(12px,calc(var(--u)*16))] font-semibold tabular-nums text-tx transition-colors duration-150 hover:bg-white hover:text-ink"
        >
          {compact ? `+${others}` : t('sport.moreChannels', { n: others })}
        </button>
      ) : null}
    </>
  )
}
