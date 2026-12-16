import { clock } from '@/lib/fmt'
import { useT } from '@/i18n'
import { NoticeCard } from './NoticeCard'
import type { Match } from '@shared/types'

interface ReminderToastProps {
  match: Match
  onPlay: () => void
  onDismiss: () => void
}

/** Fires for a reminded fixture that is about to start, on the notice card. */
export function ReminderToast({ match, onPlay, onDismiss }: ReminderToastProps): React.JSX.Element {
  const t = useT()
  return (
    <div className="pointer-events-auto w-[min(480px,100%)]">
      <NoticeCard
        icon="reminder"
        caption={`${match.league} · ${clock(match.start)}`}
        title={`${match.home} – ${match.away}`}
        message={match.channelName}
        actions={[{ label: t('match.watch'), onClick: onPlay }]}
        onClose={onDismiss}
        closeLabel={t('win.close')}
      />
    </div>
  )
}
