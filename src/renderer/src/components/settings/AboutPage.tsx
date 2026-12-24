import { useDataFolder } from '@/hooks/useDataFolder'
import { useT, type Key } from '@/i18n'
import { rateUrl } from '@/lib/rateUrl'
import { SITE } from '@/lib/site'
import type { AppConfig } from '@shared/types'
import { useToast } from '../toast/ToastContext'
import { SettingsCard } from './SettingsCard'
import { SettingsCredit } from './SettingsCredit'
import { SettingsLinkRow } from './SettingsLinkRow'
import { SettingsOpenRow } from './SettingsOpenRow'
import type { SettingsPageId } from './SettingsPage'
import { SettingsRow } from './SettingsRow'
import { SettingsSubPage } from './SettingsSubPage'

interface AboutPageProps {
  config: AppConfig | null
  onPage: (page: SettingsPageId) => void
  onBack: () => void
}

/* The texts live on the site alone, so there is one copy to keep right. */
const LEGAL: { path: string; label: Key }[] = [
  { path: 'privacy', label: 'set.legal.privacy' },
  { path: 'terms', label: 'set.legal.terms' },
  { path: 'legal', label: 'set.legal.notice' },
  { path: 'copyright', label: 'set.legal.copyright' },
  { path: 'kvkk', label: 'set.legal.kvkk' }
]

const MAKER = 'Emre Zavar'

const MAKER_LINKS: { href: string; label: string }[] = [
  { href: 'https://zavaremre.com/', label: 'zavaremre.com' },
  { href: 'https://github.com/zavaremre/', label: 'GitHub' },
  { href: 'https://www.linkedin.com/in/zavaremre/', label: 'LinkedIn' },
  { href: 'https://instagram.com/zavaremre', label: 'Instagram' }
]

/** "Hakkında ve yasal": passing the app on, its papers, and who made it. */
export function AboutPage({ config, onPage, onBack }: AboutPageProps): React.JSX.Element {
  const t = useT()
  const toast = useToast()
  const dataFolder = useDataFolder()

  /* The desktop has no share sheet to hand it to, so the text goes to the clipboard. */
  const handleShare = (): void => {
    window.elembi.app
      .copyText(t('set.shareMessage', { url: `${SITE}/` }))
      .then((isCopied) => {
        if (isCopied) toast(t('set.shareCopied'))
      })
      .catch((error: unknown) => console.warn('[settings] could not copy the share text:', error))
  }

  return (
    <SettingsSubPage title={t('set.about.title')} onBack={onBack}>
      <SettingsCard>
        <SettingsLinkRow href={rateUrl(config)} label={t('set.rate')} />
        <SettingsRow label={t('set.share')}>
          <button type="button" className="settings-button" onClick={handleShare}>
            {t('set.share.copy')}
          </button>
        </SettingsRow>
        <SettingsLinkRow href={`${SITE}/`} label={t('set.website')} value={new URL(SITE).host} />
        <SettingsOpenRow label={t('set.about.licenses')} onOpen={() => onPage('licenses')} />
        <SettingsRow label={t('set.adv.data')} note={t(dataFolder.hasFailed ? 'set.adv.folderError' : 'set.adv.dataDirNote')} isLive>
          <button type="button" className="settings-button" onClick={dataFolder.open}>
            {t('set.adv.showFolder')}
          </button>
        </SettingsRow>
      </SettingsCard>
      <SettingsCard title={t('set.group.legal')}>
        {LEGAL.map(({ path, label }) => (
          <SettingsLinkRow key={path} href={`${SITE}/${path}/`} label={t(label)} />
        ))}
        <SettingsOpenRow label={t('set.legal.deleteData')} onOpen={() => onPage('deleteData')} />
      </SettingsCard>
      <SettingsCard title={t('set.about.maker')}>
        <SettingsRow label={MAKER}>
          <span className="flex flex-wrap gap-x-5 gap-y-1">
            {MAKER_LINKS.map(({ href, label }) => (
              <a key={href} href={href} target="_blank" rel="noreferrer" className="transition-colors duration-150 hover:text-tx">
                {label}
              </a>
            ))}
          </span>
        </SettingsRow>
      </SettingsCard>
      <SettingsCredit>{t('info.about.credit')}</SettingsCredit>
    </SettingsSubPage>
  )
}
