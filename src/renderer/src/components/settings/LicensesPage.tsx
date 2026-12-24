import { useT } from '@/i18n'
import { SettingsCard } from './SettingsCard'
import { SettingsCredit } from './SettingsCredit'
import { SettingsLinkRow } from './SettingsLinkRow'
import { SettingsSubPage } from './SettingsSubPage'

/** Each component with its licence and its source; the full texts travel in the package itself. */
const NOTICES = 'https://github.com/zavaremre/elembi-desktop/blob/main/THIRD_PARTY_NOTICES.md'

/** "Açık kaynak lisansları": what the app is built on, and where its facts and pictures come from. */
export function LicensesPage({ onBack }: { onBack: () => void }): React.JSX.Element {
  const t = useT()
  return (
    <SettingsSubPage title={t('set.about.licenses')} onBack={onBack}>
      <SettingsCard>
        <SettingsLinkRow href={NOTICES} label="FFmpeg" note={t('set.licenses.ffmpegNote')} value="LGPL 2.1 / LGPL 3" />
        <SettingsLinkRow href={NOTICES} label="Electron" note={t('set.licenses.electronNote')} value="MIT" />
        <SettingsLinkRow href={NOTICES} label="Chromium" note={t('set.licenses.chromiumNote')} value={t('set.licenses.chromium')} />
      </SettingsCard>
      <SettingsCard title={t('set.licenses.sources')}>
        <SettingsLinkRow href="https://www.themoviedb.org/" label="TMDB" note={t('set.licenses.tmdbNote')} value="themoviedb.org" />
        <SettingsLinkRow href="https://www.thesportsdb.com/" label="TheSportsDB" note={t('set.licenses.sportsDbNote')} value="thesportsdb.com" />
      </SettingsCard>
      <SettingsCredit>{t('info.about.credit')}</SettingsCredit>
    </SettingsSubPage>
  )
}
