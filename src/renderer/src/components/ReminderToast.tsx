import { clock } from '@/lib/fmt'
import { useT } from '@/i18n'
import { useCompetitionLabel } from '@/hooks/useCompetitionLabel'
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
  const competitionOf = useCompetitionLabel()
  return (
    <div className="pointer-events-auto w-full">
      <NoticeCard
        icon="reminder"
        caption={`${competitionOf(match)} · ${clock(match.start)}`}
        title={`${match.home} – ${match.away}`}
        message={match.channelName}
        actions={[{ label: t('match.watch'), onClick: onPlay }]}
        onClose={onDismiss}
        closeLabel={t('win.close')}
      />
    </div>
  )
}
