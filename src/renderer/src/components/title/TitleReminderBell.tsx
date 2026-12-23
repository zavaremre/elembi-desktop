import { useT } from '@/i18n'
import { useTitleReminders } from '@/hooks/useTitleReminders'
import { reminderWhen } from '@/lib/reminders'
import type { VodItem } from '@shared/types'
import { ReminderBell } from '../ReminderBell'

export interface TitleReminderBellProps {
  /** The provider's entry the reminder opens again. */
  item: VodItem
  title: string
  image: string | null
}

/** "Hatırlat" on a film's or a series' picture: asks for a day and an hour, and says them once they are set. */
export function TitleReminderBell({ item, title, image }: TitleReminderBellProps): React.JSX.Element | null {
  const t = useT()
  const reminders = useTitleReminders()
  /* Its name and poster would come up over any page, whoever is at the screen by then. */
  if (item.adult) return null
  const kept = reminders.of(item)
  return (
    <ReminderBell
      title={title}
      isSet={kept !== null}
      isLarge
      when={kept ? reminderWhen(kept.at, t) : undefined}
      opensDialog
      onToggle={() => reminders.ask(item, { title, image })}
    />
  )
}
