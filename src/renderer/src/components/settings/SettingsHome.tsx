import { useT } from '@/i18n'
import { AppCard } from './AppCard'
import { ConnectionCard } from './ConnectionCard'
import { MissingFfmpegNotice } from './MissingFfmpegNotice'
import type { SettingsPageProps } from './SettingsPage'
import { WatchingCard } from './WatchingCard'

/** Settings itself: everything on one page, the rest one step behind a row. */
export function SettingsHome({
  onPage,
  connection,
  watchHistory,
  reminders,
  config,
  onLanguage,
  onUpdateCheck
}: SettingsPageProps): React.JSX.Element {
  const t = useT()
  return (
    <>
      <h1 className="page-title mb-7 font-[650]">{t('set.title')}</h1>
      <ConnectionCard {...connection} />
      <MissingFfmpegNotice />
      <WatchingCard watchHistory={watchHistory} reminderCount={reminders.reminders.length} onOpenReminders={() => onPage('reminders')} />
      {config ? (
        <AppCard config={config} onLanguage={onLanguage} onUpdateCheck={onUpdateCheck} onOpenAbout={() => onPage('about')} />
      ) : null}
    </>
  )
}
