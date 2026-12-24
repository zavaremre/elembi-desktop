import { useUpdateCheck } from '@/hooks/useUpdateCheck'
import { LANGUAGES, useLang, useT, type Lang } from '@/i18n'
import { SITE } from '@/lib/site'
import type { AppConfig } from '@shared/types'
import { Segmented } from '../Segmented'
import { Switch } from '../Switch'
import { SettingsCard } from './SettingsCard'
import { SettingsLinkRow } from './SettingsLinkRow'
import { SettingsOpenRow } from './SettingsOpenRow'
import { SettingsRow } from './SettingsRow'
import { VersionRow } from './VersionRow'

interface AppCardProps {
  config: AppConfig
  onLanguage: (lang: Lang) => void
  /** Switches the daily release check, and with it the only call to GitHub. */
  onUpdateCheck: (isOn: boolean) => void
  onOpenAbout: () => void
}

const LANGUAGE_OPTIONS = LANGUAGES.map(({ id, label }) => ({ value: id, text: label }))

/** "Uygulama": its language, its version, the help, and the page about it. */
export function AppCard({ config, onLanguage, onUpdateCheck, onOpenAbout }: AppCardProps): React.JSX.Element {
  const t = useT()
  const lang = useLang()
  /* A store copy is updated by its store, which refuses apps that do it themselves. */
  const updatesItself = config.store === null
  const update = useUpdateCheck(updatesItself && config.updateCheck)

  return (
    <SettingsCard title={t('set.group.app')}>
      <SettingsRow label={t('set.language')}>
        <Segmented label={t('set.language')} options={LANGUAGE_OPTIONS} value={lang} onSelect={onLanguage} />
      </SettingsRow>
      <VersionRow version={config.version} update={updatesItself ? update : null} isCheckOn={config.updateCheck} />
      {updatesItself ? (
        <SettingsRow label={t('set.upd.auto')}>
          <Switch label={t('set.upd.auto')} isOn={config.updateCheck} onChange={onUpdateCheck} />
        </SettingsRow>
      ) : null}
      <SettingsLinkRow href={`${SITE}/support/`} label={t('set.legal.help')} />
      <SettingsOpenRow label={t('set.about.title')} onOpen={onOpenAbout} />
    </SettingsCard>
  )
}
