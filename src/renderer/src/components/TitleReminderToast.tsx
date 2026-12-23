import { useT } from '@/i18n'
import { reminderWhen } from '@/lib/reminders'
import { NoticeCard } from './NoticeCard'
import type { TitleReminder } from '@shared/types'

interface TitleReminderToastProps {
  reminder: TitleReminder
  /** Absent when the subscription no longer has the title. */
  onOpen?: () => void
  onDismiss: () => void
}

/** A film or series whose hour has come. One picked for an evening the app was closed says which evening that was. */
export function TitleReminderToast({ reminder, onOpen, onDismiss }: TitleReminderToastProps): React.JSX.Element {
  const t = useT()
  return (
    <div className="pointer-events-auto w-full">
      <NoticeCard
        icon="reminder"
        picture={reminder.image}
        caption={reminderWhen(reminder.at, t)}
        title={reminder.title}
        message={t('reminder.title.now')}
        actions={onOpen ? [{ label: t('set.open'), onClick: onOpen }] : []}
        onClose={onDismiss}
        closeLabel={t('win.close')}
      />
    </div>
  )
}
