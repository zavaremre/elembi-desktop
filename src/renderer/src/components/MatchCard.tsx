import { useState } from 'react'
import { useT, type Translate } from '@/i18n'
import { useCompetitionLabel } from '@/hooks/useCompetitionLabel'
import { clock } from '@/lib/fmt'
import type { Match } from '@shared/types'

/** Kick-off this close reads "STARTING" beside the channel (SportPage.kt STARTING_MS). */
const STARTING_MS = 2 * 3600_000

interface MatchCardProps {
  match: Match
  badges: Map<string, string>
  /** Passed in so a row of cards moves on together as kick-offs come and go. */
  now: number
  /** Tomorrow's row: the TV's short card, one line of "Home – Away". */
  short?: boolean
  /** Only for a match still to come: the desktop keeps reminders, shown when the pointer is on the card. */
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

const isRecorded = (match: Match): boolean => match.tag === 'replay' || match.tag === 'highlights'

/** The card's corner: the minute while it is on (or LIVE), else the kick-off. */
function corner(match: Match, now: number, t: Translate): { text: string; live: boolean } {
  const live = match.start <= now && match.stop > now && !isRecorded(match)
  if (!live) return { text: clock(match.start), live: false }
  if (match.clock === 'halftime') return { text: t('match.halfTime'), live: true }
  if (match.clock) return { text: `${match.clock.minute}${match.clock.added ? '+' : ''}'`, live: true }
  return { text: t('match.live'), live: true }
}

/** What a card still to come says beside its channel (SportPage.kt note). */
function note(match: Match, now: number, t: Translate): string | null {
  if (match.tag === 'replay') return t('match.replay')
  if (match.tag === 'highlights') return t('match.highlights')
  if (match.alternatives?.length) return t('sport.moreChannels', { n: match.alternatives.length })
  if (match.start > now && match.start - now < STARTING_MS) return t('match.starting')
  return null
}

function TeamLine({ name, badge, goals }: { name: string; badge?: string | null; goals?: string }): React.JSX.Element {
  const [failed, setFailed] = useState(false)
  return (
    <span className="flex min-w-0 items-center gap-[calc(var(--u)*12)] text-[max(15px,calc(var(--u)*22))] font-semibold">
      <span className="grid h-[max(22px,calc(var(--u)*30))] w-[max(22px,calc(var(--u)*30))] flex-none place-items-center overflow-hidden rounded-full bg-white/10 text-[10px] font-bold text-white/70">
        {badge && !failed ? (
          <img src={badge} alt="" loading="lazy" onError={() => setFailed(true)} className="h-full w-full object-contain" />
        ) : (
          <span aria-hidden="true">{initials(name)}</span>
        )}
      </span>
      <span className="min-w-0 flex-1 truncate">{name}</span>
      {goals !== undefined ? <span className="font-bold tabular-nums">{goals}</span> : null}
    </span>
  )
}

/**
 * A match as the TV's card (apps/tv-android sport/SportCards.kt MatchCard, 400 x 200): the league and the
 * minute (in red while live) or kick-off on top, a line per side with its badge and the score, and at the
 * foot the channel, plain while live, on its plate with a note before. Tomorrow's row has the short card.
 */
export function MatchCard({ match, badges, now, short = false, reminded, onRemind, onPlay }: MatchCardProps): React.JSX.Element {
  const t = useT()
  const competitionOf = useCompetitionLabel()
  const competition = competitionOf(match)
  const top = corner(match, now, t)
  const upcoming = match.start > now && !isRecorded(match)
  const remark = top.live ? null : note(match, now, t)
  const spoken = [`${match.home} – ${match.away}`, competition, top.text, match.channelName].join(', ')

  return (
    <div className="group/match relative w-[max(280px,calc(var(--u)*400))] flex-none">
      <button
        type="button"
        onClick={onPlay}
        aria-label={spoken}
        className={`flex w-full flex-col rounded-[var(--radius-card)] bg-surf px-[calc(var(--u)*24)] text-left transition-[transform,background-color,box-shadow] duration-150 hover:scale-[1.035] hover:bg-surf2 hover:shadow-[0_0_0_calc(var(--u)*4)_#fff] ${
          short ? 'h-[max(86px,calc(var(--u)*120))] py-[calc(var(--u)*18)]' : 'h-[max(150px,calc(var(--u)*200))] py-[calc(var(--u)*22)]'
        }`}
      >
        <span className="flex items-center gap-3 text-[max(12px,calc(var(--u)*16))]">
          <span className="min-w-0 flex-1 truncate font-semibold text-white/55">{competition}</span>
          <span className={`flex-none font-bold tabular-nums ${top.live ? 'text-rec' : 'text-tx'}`}>{top.text}</span>
        </span>
        <span className="flex-1" />
        {short ? (
          <span className="truncate text-[max(15px,calc(var(--u)*21))] font-semibold">
            {match.home} – {match.away}
          </span>
        ) : (
          <>
            <TeamLine name={match.home} badge={match.homeLogo ?? badges.get(match.home)} goals={match.score?.home} />
            <span className="mt-[calc(var(--u)*10)]">
              <TeamLine name={match.away} badge={match.awayLogo ?? badges.get(match.away)} goals={match.score?.away} />
            </span>
            <span className="flex-1" />
            <span className="flex items-center gap-3 text-[max(11.5px,calc(var(--u)*15))] font-medium text-white/55">
              {top.live ? (
                <span className="min-w-0 flex-1 truncate text-[max(12px,calc(var(--u)*16))]">{match.channelName}</span>
              ) : (
                <>
                  <span className="plate h-[max(24px,calc(var(--u)*32))] max-w-[70%] truncate rounded-[calc(var(--u)*10)] px-[calc(var(--u)*10)] text-[max(11px,calc(var(--u)*14))] font-bold">
                    {match.channelName}
                  </span>
                  <span className="flex-1" />
                  {remark ? <span className={upcoming && onRemind && !reminded ? 'group-hover/match:invisible' : reminded ? 'invisible' : ''}>{remark}</span> : null}
                </>
              )}
            </span>
          </>
        )}
      </button>
      {upcoming && onRemind && !short ? (
        <button
          type="button"
          onClick={onRemind}
          aria-pressed={Boolean(reminded)}
          className={`absolute right-[calc(var(--u)*24)] bottom-[calc(var(--u)*20)] flex h-[max(24px,calc(var(--u)*32))] items-center gap-1.5 rounded-full px-3 text-[max(11px,calc(var(--u)*14))] font-semibold transition-opacity ${
            reminded ? 'bg-white text-ink' : 'bg-white/14 text-tx opacity-0 group-hover/match:opacity-100 focus-visible:opacity-100'
          }`}
        >
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <path d="M18 8a6 6 0 1 0-12 0c0 7-3 8-3 8h18s-3-1-3-8" />
            <path d="M13.7 21a2 2 0 0 1-3.4 0" />
          </svg>
          {reminded ? t('match.reminded') : t('match.remind')}
        </button>
      ) : null}
    </div>
  )
}
