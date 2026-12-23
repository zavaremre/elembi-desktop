import type { Reminders } from '@/hooks/useReminders'
import { useT } from '@/i18n'
import type { BoardEntry } from '@/lib/sportBoard'
import type { Match } from '@shared/types'
import { NextMatchRow } from './NextMatchRow'

interface NextMatchesProps {
  entries: BoardEntry[]
  now: number
  reminders: Reminders
  onPlay: (match: Match, channelId: number) => void
  onSeeAll: () => void
}

/** The card beside the large one: the next few games to come, each with its hour, its channel and a bell. */
export function NextMatches({ entries, now, reminders, onPlay, onSeeAll }: NextMatchesProps): React.JSX.Element {
  const t = useT()
  const title = t('sport.row.next')
  return (
    <section aria-label={title} className="flex h-[460px] flex-col rounded-[28px] bg-surf px-3 pt-[22px] pb-3">
      <div className="flex items-center justify-between gap-3 px-3 pb-3">
        <h2 className="section-title min-w-0 truncate">{title}</h2>
        <button
          type="button"
          onClick={onSeeAll}
          aria-label={`${t('sport.all')}: ${title}`}
          className="relative flex-none text-14 font-semibold text-white/75 transition-colors duration-150 after:absolute after:-inset-2.5 hover:text-tx"
        >
          {t('sport.all')}
        </button>
      </div>
      <ul>
        {entries.map((entry) => (
          <NextMatchRow key={entry.key} entry={entry} now={now} reminders={reminders} onPlay={onPlay} />
        ))}
      </ul>
    </section>
  )
}
