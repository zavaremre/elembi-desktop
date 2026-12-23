import type { CSSProperties } from 'react'
import { useCompetitionLabel } from '@/hooks/useCompetitionLabel'
import type { Reminders } from '@/hooks/useReminders'
import { matchReminder } from '@/lib/reminders'
import { POSTER, type BoardEntry } from '@/lib/sportBoard'
import type { Match } from '@shared/types'
import { MatchPoster } from './MatchPoster'

/** What every match card on the page is given besides its game. */
export interface MatchCards {
  now: number
  badges: Map<string, string>
  reminders: Reminders
  onPlay: (match: Match, channelId: number) => void
  onChannels: (match: Match, anchor: HTMLElement) => void
}

interface MatchLineProps {
  entries: BoardEntry[]
  columns: number
  cards: MatchCards
  /** The list's name where the cards are a list of their own; without it they belong to the list around them. */
  label?: string
  className?: string
  style?: CSSProperties
}

/** Match cards across the page's columns, line under line. */
export function MatchLine({ entries, columns, cards, label, className = '', style }: MatchLineProps): React.JSX.Element {
  const competitionOf = useCompetitionLabel()
  const { now, badges, reminders, onPlay, onChannels } = cards
  return (
    <div
      role={label ? 'list' : 'none'}
      aria-label={label}
      className={`grid content-start px-[var(--pad)] ${className}`}
      style={{ gap: POSTER.gap, gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`, ...style }}
    >
      {entries.map((entry) => (
        <MatchPoster
          key={entry.key}
          entry={entry}
          now={now}
          badges={badges}
          reminded={reminders.has(entry.match)}
          onRemind={(match) => reminders.toggle(matchReminder(match, competitionOf(match)))}
          onPlay={onPlay}
          onChannels={onChannels}
        />
      ))}
    </div>
  )
}
