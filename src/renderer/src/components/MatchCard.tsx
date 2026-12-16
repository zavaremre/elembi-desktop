import { useState } from 'react'
import { useT, type Translate } from '@/i18n'
import { clock } from '@/lib/fmt'
import type { Match } from '@shared/types'

interface MatchCardProps {
  match: Match
  badges: Map<string, string>
  /** Passed in so a row of cards moves on together as kick-offs come and go. */
  now: number
  /** Only for a match still to come; a live or replayed one plays when the card is clicked. */
  reminded?: boolean
  onRemind?: () => void
  onPlay: () => void
}

const initials = (name: string): string =>
  name
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0] ?? '')
    .join('')
    .toLocaleUpperCase('tr')

/** What the card's corner says: the minute while it is on, the kick-off before it, TEKRAR for a replay. */
function corner(match: Match, now: number, t: Translate): { text: string; live: boolean } {
  if (match.tag === 'replay') return { text: t('match.replay'), live: false }
  if (match.tag === 'highlights') return { text: t('match.highlights'), live: false }
  if (match.start > now) return { text: clock(match.start), live: false }
  if (match.clock === 'halftime') return { text: t('match.halftime'), live: true }
  if (match.clock) return { text: `${match.clock.minute}${match.clock.added ? '+' : ''}'`, live: true }
  return { text: t('match.live'), live: true }
}

function TeamLine({ name, badge, goals }: { name: string; badge?: string | null; goals?: string }): React.JSX.Element {
  const [failed, setFailed] = useState(false)
  return (
    <span className="flex min-w-0 items-center gap-2.5 text-[clamp(15px,1.1vw,19px)] font-semibold">
      {badge && !failed ? (
        <img src={badge} alt="" loading="lazy" onError={() => setFailed(true)} className="h-[22px] w-[22px] flex-none object-contain" />
      ) : (
        <span aria-hidden="true" className="grid h-[22px] w-[22px] flex-none place-items-center rounded-full bg-white/10 text-[9px] font-bold text-tx2">
          {initials(name)}
        </span>
      )}
      <span className="min-w-0 flex-1 truncate">{name}</span>
      {goals !== undefined ? <span className="font-bold tabular-nums">{goals}</span> : null}
    </span>
  )
}

/**
 * A match as the TV's sports and home rows draw it: the league and the minute (in red while live) at the
 * top, the two teams with their badges and the score, and the channel at the foot. The whole card plays;
 * a match still to come carries a reminder button instead.
 */
export function MatchCard({ match, badges, now, reminded, onRemind, onPlay }: MatchCardProps): React.JSX.Element {
  const t = useT()
  const top = corner(match, now, t)
  const upcoming = match.start > now && match.tag !== 'replay' && match.tag !== 'highlights'
  const spoken = [`${match.home} – ${match.away}`, match.league, top.text, match.channelName].join(', ')

  return (
    <div className="relative w-[var(--wide-w)] flex-none">
      <button
        type="button"
        onClick={onPlay}
        aria-label={spoken}
        className={`tile flex w-full flex-col justify-between gap-2 p-[clamp(14px,1.25vw,22px)] text-left ${upcoming && onRemind ? 'aspect-[16/9]' : 'aspect-[2/1]'}`}
      >
        <span className="flex items-center justify-between gap-3 text-[12.5px] font-semibold text-white/60">
          <span className="truncate">{match.league}</span>
          <span className={`flex flex-none items-center gap-1.5 font-bold tabular-nums ${top.live ? 'text-rec' : 'text-tx'}`}>
            {top.live ? <i className="pulse" /> : null}
            {top.text}
          </span>
        </span>
        <span className="flex flex-col gap-2">
          <TeamLine name={match.home} badge={match.homeLogo ?? badges.get(match.home)} goals={match.score?.home} />
          <TeamLine name={match.away} badge={match.awayLogo ?? badges.get(match.away)} goals={match.score?.away} />
        </span>
        <span className="truncate pr-[104px] text-[12.5px] font-medium text-white/55">{match.channelName}</span>
      </button>
      {upcoming && onRemind ? (
        <button
          type="button"
          onClick={onRemind}
          aria-pressed={Boolean(reminded)}
          className={`absolute right-[clamp(10px,1vw,16px)] bottom-[clamp(10px,1vw,16px)] flex h-8 items-center gap-1.5 rounded-full px-3 text-[12.5px] font-semibold transition-colors ${
            reminded ? 'bg-white text-ink' : 'bg-white/10 text-tx hover:bg-white/18'
          }`}
        >
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <path d="M18 8a6 6 0 1 0-12 0c0 7-3 8-3 8h18s-3-1-3-8" />
            <path d="M13.7 21a2 2 0 0 1-3.4 0" />
          </svg>
          {reminded ? t('match.reminded') : t('match.remind')}
        </button>
      ) : null}
    </div>
  )
}
