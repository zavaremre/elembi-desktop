import type { UpdateCheck } from '@/hooks/useUpdateCheck'
import { useT, type Translate } from '@/i18n'
import { SettingsRow } from './SettingsRow'

interface VersionRowProps {
  version: string
  /** Null for a copy its store updates: only the version is shown. */
  update: UpdateCheck | null
  /** The daily check is switched on; off, nothing is asked and nothing is claimed. */
  isCheckOn: boolean
}

interface VersionWords {
  /** Beside the button. */
  value: string
  /** Under the label, for what takes a sentence. */
  note: string | null
}

/** The version, and only what a check that ran has found. */
function versionWords({ version, update, isCheckOn }: VersionRowProps, t: Translate): VersionWords {
  const only = (note: string | null = null): VersionWords => ({ value: version, note })
  if (!update || !isCheckOn) return only()
  const { state, found } = update
  if (state === 'busy') return { value: t('set.upd.checking'), note: null }
  if (state === 'failed') return only(t('set.upd.failed'))
  if (!found) return state === 'done' ? { value: t('set.upd.current', { version }), note: null } : only()
  if (found.state === 'downloading') return only(t('set.upd.downloading', { version: found.version, percent: found.percent }))
  return only(t(found.state === 'ready' ? 'set.upd.ready' : 'set.upd.found', { version: found.version }))
}

/** "Sürüm": which one this is, whether there is a newer one, and the one thing to do about it. */
export function VersionRow(props: VersionRowProps): React.JSX.Element {
  const t = useT()
  const { update, isCheckOn } = props
  const found = isCheckOn ? update?.found : null

  const action = (): React.ReactNode => {
    if (!update) return null
    if (found?.state === 'ready') {
      return (
        <button type="button" className="settings-button" onClick={update.install}>
          {t('update.restart')}
        </button>
      )
    }
    /* This copy cannot install it (a .deb, the portable zip): the browser opens the download. */
    if (found?.state === 'notify') {
      return (
        <a href={found.url} target="_blank" rel="noreferrer" className="settings-button">
          {t('set.upd.download')}
        </a>
      )
    }
    return (
      <button type="button" className="settings-button" disabled={!isCheckOn || update.state === 'busy' || found?.state === 'downloading'} onClick={update.check}>
        {t('set.upd.check')}
      </button>
    )
  }

  const { value, note } = versionWords(props, t)
  return (
    <SettingsRow label={t('set.version')} note={note} isLive>
      <span role="status">{value}</span>
      {action()}
    </SettingsRow>
  )
}
