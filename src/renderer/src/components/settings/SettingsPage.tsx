import type { WatchHistoryControls } from '@/hooks/useWatchHistory'
import { useT, type Lang } from '@/i18n'
import type { AppConfig } from '@shared/types'
import { RemindersPane, type RemindersPaneProps } from '../RemindersPane'
import { AboutPage } from './AboutPage'
import type { ConnectionCardProps } from './ConnectionCard'
import { DeleteDataPage } from './DeleteDataPage'
import { LicensesPage } from './LicensesPage'
import { SettingsHome } from './SettingsHome'
import { SettingsSubPage } from './SettingsSubPage'

/** The pages behind a row of Settings. They are steps in the app's own history, so Back leads out of them. */
export type SettingsPageId = 'reminders' | 'about' | 'licenses' | 'deleteData'

export interface SettingsPageProps {
  /** The page that is open; null for Settings itself. */
  page: SettingsPageId | null
  onPage: (page: SettingsPageId) => void
  onBack: () => void
  /** Null until the main process has answered. */
  config: AppConfig | null
  connection: ConnectionCardProps
  watchHistory: WatchHistoryControls
  reminders: RemindersPaneProps
  onLanguage: (lang: Lang) => void
  onUpdateCheck: (isOn: boolean) => void
  closePlayer: () => void
  /** Everything was deleted: the app starts over. */
  onForgotten: () => void
}

/** "Ayarlar" and the pages inside it, in one narrow column. */
export function SettingsPage(props: SettingsPageProps): React.JSX.Element {
  return (
    <main className="shell px-[var(--pad)] pt-[calc(var(--u)*16)] pb-[calc(var(--u)*96)]">
      <div className="mx-auto mt-5 max-w-[720px]">
        <OpenPage {...props} />
      </div>
    </main>
  )
}

function OpenPage(props: SettingsPageProps): React.JSX.Element {
  const t = useT()
  const { page, onPage, onBack, config, watchHistory, reminders, closePlayer, onForgotten } = props
  switch (page) {
    case null:
      return <SettingsHome {...props} />
    case 'reminders':
      return (
        <SettingsSubPage title={t('set.nav.reminders')} onBack={onBack}>
          <RemindersPane {...reminders} />
        </SettingsSubPage>
      )
    case 'about':
      return <AboutPage config={config} onPage={onPage} onBack={onBack} />
    case 'licenses':
      return <LicensesPage onBack={onBack} />
    case 'deleteData':
      return <DeleteDataPage onClearHistory={watchHistory.clear} closePlayer={closePlayer} onForgotten={onForgotten} onBack={onBack} />
  }
}
