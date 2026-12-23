import type { ReactNode } from 'react'
import { useT } from '@/i18n'
import { reminderWhen } from '@/lib/reminders'
import { isTitleReminder, reminderTime } from '@shared/reminders'
import type { AnyReminder } from '@shared/types'
import { RemoveButton } from './RemoveButton'

interface ReminderRowProps {
  reminder: AnyReminder
  /** Its title's page, or its channel in Live TV. Null when the subscription no longer has it: the row only says so much then. */
  onOpen: (() => void) | null
  onRemove: () => void
}

const GLYPHS: Record<'vod' | 'series' | 'live', ReactNode> = {
  vod: (
    <>
      <rect x="3.5" y="4.5" width="17" height="15" rx="2.5" />
      <path d="M8 4.5v15M16 4.5v15M3.5 9.5H8M3.5 14.5H8M16 9.5h4.5M16 14.5h4.5" />
    </>
  ),
  series: (
    <>
      <rect x="3.5" y="9" width="17" height="11" rx="2.5" />
      <path d="M6 6h12M8.5 3h7" />
    </>
  ),
  live: (
    <>
      <rect x="3" y="5" width="18" height="12" rx="2.5" />
      <path d="M8.5 20.5h7" />
    </>
  )
}

/** One reminder still to come: what it is of, when, and its ✕. Pressing it opens what it is about. */
export function ReminderRow({ reminder, onOpen, onRemove }: ReminderRowProps): React.JSX.Element {
  const t = useT()
  const kind = isTitleReminder(reminder) ? reminder.kind : 'live'
  const about = isTitleReminder(reminder) ? t(reminder.kind === 'series' ? 'hero.kind.tv' : 'hero.kind.movie') : reminder.channelName
  const words = (
    <>
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="flex-none text-tx2">
        {GLYPHS[kind]}
      </svg>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-16 font-semibold">{reminder.title || about}</span>
        <span className="mt-[calc(var(--u)*4)] block truncate text-12 font-medium text-white/55">
          {reminderWhen(reminderTime(reminder), t)} · {about}
        </span>
      </span>
    </>
  )
  return (
    <li className="reminder-row">
      {onOpen ? (
        <button type="button" onClick={onOpen} className="reminder-row-main">
          {words}
        </button>
      ) : (
        <div className="reminder-row-main">{words}</div>
      )}
      <RemoveButton label={t('reminder.list.remove', { title: reminder.title || about })} onRemove={onRemove} />
    </li>
  )
}
