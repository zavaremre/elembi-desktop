import { clock } from '@/lib/fmt'
import { useT } from '@/i18n'
import { NoticeCard } from './NoticeCard'
import type { Reminder } from '@shared/types'

interface ReminderToastProps {
  reminder: Reminder
  /** Absent when the subscription no longer has the channel. */
  onPlay?: () => void
  onDismiss: () => void
}

/** A reminded match or programme that is about to start, on the notice card. */
export function ReminderToast({ reminder, onPlay, onDismiss }: ReminderToastProps): React.JSX.Element {
  const t = useT()
  const time = clock(reminder.start)
  return (
    <div className="pointer-events-auto w-full">
      <NoticeCard
        icon="reminder"
        caption={reminder.caption ? `${reminder.caption} · ${time}` : time}
        title={reminder.title}
        message={reminder.channelName}
        actions={onPlay ? [{ label: t('match.watch'), onClick: onPlay }] : []}
        onClose={onDismiss}
        closeLabel={t('win.close')}
      />
    </div>
  )
}
