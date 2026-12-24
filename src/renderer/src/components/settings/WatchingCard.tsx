import { useAdultGate } from '@/hooks/useAdultGate'
import type { WatchHistoryControls } from '@/hooks/useWatchHistory'
import { useT } from '@/i18n'
import { ClearHistoryButton } from '../ClearHistoryButton'
import { Switch } from '../Switch'
import { SettingsCard } from './SettingsCard'
import { SettingsOpenRow } from './SettingsOpenRow'
import { SettingsRow } from './SettingsRow'

interface WatchingCardProps {
  watchHistory: WatchHistoryControls
  reminderCount: number
  onOpenReminders: () => void
}

/** "İzleme": what the app remembers, what it reminds of, and what it keeps out of sight. */
export function WatchingCard({ watchHistory, reminderCount, onOpenReminders }: WatchingCardProps): React.JSX.Element {
  const t = useT()
  const adult = useAdultGate()
  return (
    <SettingsCard title={t('set.group.watching')}>
      <SettingsRow label={t('history.keep')}>
        <Switch label={t('history.keep')} isOn={watchHistory.isKept} onChange={watchHistory.setKept} />
      </SettingsRow>
      {/* Stays usable while the switch is off: what was stored before it is still there to be cleared. */}
      <SettingsRow label={t('set.history.clear')} note={t('set.history.clearNote')}>
        <ClearHistoryButton className="settings-button" label={t('history.clearConfirm')} onClear={watchHistory.clear} />
      </SettingsRow>
      <SettingsOpenRow
        label={t('set.nav.reminders')}
        value={reminderCount > 0 ? t('set.reminders.count', { n: reminderCount }) : t('set.reminders.none')}
        onOpen={onOpenReminders}
      />
      {/* The over-18 answer (decision 2026-12-19); it is given where an adult title is opened, and taken back here. */}
      <SettingsRow label={t('settings.adult')}>
        {t(adult.confirmed ? 'settings.adultConfirmed' : 'settings.adultHidden')}
        {adult.confirmed ? (
          <button type="button" className="settings-button" onClick={adult.revoke}>
            {t('settings.adultRevoke')}
          </button>
        ) : null}
      </SettingsRow>
    </SettingsCard>
  )
}
