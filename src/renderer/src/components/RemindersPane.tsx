import { useT } from '@/i18n'
import { reminderKey } from '@shared/reminders'
import type { AnyReminder } from '@shared/types'
import { ReminderRow } from './ReminderRow'

export interface RemindersPaneProps {
  /** Every reminder still to come, the soonest first. */
  reminders: readonly AnyReminder[]
  /** Opens what a reminder is about; null when the subscription no longer has it. */
  openerOf: (reminder: AnyReminder) => (() => void) | null
  onRemove: (reminder: AnyReminder) => void
}

/** Settings' list of the reminders: films, series, matches and programmes in the order they go off. */
export function RemindersPane({ reminders, openerOf, onRemove }: RemindersPaneProps): React.JSX.Element {
  const t = useT()
  return (
    <>
      <h3 className="text-18 font-bold tracking-[-0.02em]">{t('set.nav.reminders')}</h3>
      <p className="mt-[calc(var(--u)*8)] max-w-[calc(var(--u)*900)] text-14 leading-[1.8] font-medium text-white/55">
        {t(reminders.length ? 'reminder.list.lead' : 'reminder.list.none')}
      </p>
      {reminders.length ? (
        <ul className="mt-[calc(var(--u)*20)]">
          {reminders.map((reminder) => (
            <ReminderRow key={reminderKey(reminder)} reminder={reminder} onOpen={openerOf(reminder)} onRemove={() => onRemove(reminder)} />
          ))}
        </ul>
      ) : null}
    </>
  )
}
