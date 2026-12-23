import { ReminderBell } from '@/components/ReminderBell'
import { useCompetitionLabel } from '@/hooks/useCompetitionLabel'
import type { Reminders } from '@/hooks/useReminders'
import { useT } from '@/i18n'
import { shortChannelName } from '@/lib/channels'
import { clock } from '@/lib/fmt'
import { matchReminder } from '@/lib/reminders'
import type { BoardEntry } from '@/lib/sportBoard'
import { startsText } from '@/lib/sportPage'
import type { Match } from '@shared/types'

interface NextMatchRowProps {
  entry: BoardEntry
  now: number
  reminders: Reminders
  onPlay: (match: Match, channelId: number) => void
}

/** One game to come: its hour, who plays, where and how soon. A press opens its channel; the bell sits above that. */
export function NextMatchRow({ entry, now, reminders, onPlay }: NextMatchRowProps): React.JSX.Element {
  const t = useT()
  const competitionOf = useCompetitionLabel()
  const { match } = entry
  const teams = `${match.home} – ${match.away}`
  const channel = shortChannelName(match.channelName)
  const starts = startsText(entry.start, now, t)
  return (
    <li className="relative grid h-[77px] grid-cols-[52px_minmax(0,1fr)_36px] items-center gap-3 rounded-[16px] px-3 transition-colors duration-150 hover:bg-white/5">
      <span aria-hidden="true" className="text-16 font-bold tabular-nums">
        {clock(entry.start)}
      </span>
      <button
        type="button"
        onClick={() => onPlay(match, match.channelId)}
        aria-label={`${teams}, ${t('sport.spoken.startsAt', { time: clock(entry.start) })}, ${starts}, ${t('sport.playOn', { channel })}`}
        className="row-cover min-w-0 text-left"
      >
        <span title={teams} className="block truncate text-14 leading-5 font-semibold">
          {teams}
        </span>
        <span className="flex text-12 leading-[18px] text-tx2">
          <span title={match.channelName} className="truncate">
            {channel}
          </span>
          <span className="flex-none whitespace-pre">, {starts}</span>
        </span>
      </button>
      <span className="relative">
        <ReminderBell title={teams} isSet={reminders.has(match)} onToggle={() => reminders.toggle(matchReminder(match, competitionOf(match)))} />
      </span>
    </li>
  )
}
