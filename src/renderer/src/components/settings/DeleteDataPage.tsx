import { useState } from 'react'
import { useForgetEverything } from '@/hooks/useForgetEverything'
import { useT } from '@/i18n'
import { SITE } from '@/lib/site'
import { ClearHistoryButton } from '../ClearHistoryButton'
import { ConfirmModal } from '../ConfirmModal'
import { SettingsCard } from './SettingsCard'
import { SettingsCredit } from './SettingsCredit'
import { SettingsLinkRow } from './SettingsLinkRow'
import { SettingsRow } from './SettingsRow'
import { SettingsSubPage } from './SettingsSubPage'

interface DeleteDataPageProps {
  onClearHistory: () => void
  closePlayer: () => void
  /** Everything was deleted: the app starts over. */
  onForgotten: () => void
  onBack: () => void
}

/** "Verilerini sil": the whole app, the history alone, or what was written to the support address. */
export function DeleteDataPage({ onClearHistory, closePlayer, onForgotten, onBack }: DeleteDataPageProps): React.JSX.Element {
  const t = useT()
  const [isAsking, setIsAsking] = useState(false)
  const { state, forget } = useForgetEverything(closePlayer, onForgotten)
  const isBusy = state === 'busy'

  const handleConfirm = (): void => {
    setIsAsking(false)
    forget()
  }

  return (
    <SettingsSubPage title={t('set.legal.deleteData')} onBack={onBack}>
      <SettingsCard>
        <SettingsRow label={t('set.delete.all')} note={t(state === 'failed' ? 'set.delete.failed' : 'set.delete.allNote')} isLive>
          <button type="button" className="settings-button is-destructive" disabled={isBusy} onClick={() => setIsAsking(true)}>
            {t(isBusy ? 'set.delete.busy' : 'set.delete.confirm')}
          </button>
        </SettingsRow>
        <SettingsRow label={t('set.delete.history')} note={t('set.history.clearNote')}>
          <ClearHistoryButton className="settings-button" label={t('history.clearConfirm')} onClear={onClearHistory} />
        </SettingsRow>
        <SettingsLinkRow href={`${SITE}/delete-data/`} label={t('set.delete.support')} note={t('set.delete.supportNote')} />
      </SettingsCard>
      <SettingsCredit tone="note">{t('set.delete.foot')}</SettingsCredit>
      {isAsking ? (
        <ConfirmModal
          title={t('set.delete.askTitle')}
          body={t('set.delete.askBody')}
          confirmLabel={t('set.delete.confirm')}
          isDestructive
          onConfirm={handleConfirm}
          onCancel={() => setIsAsking(false)}
        />
      ) : null}
    </SettingsSubPage>
  )
}
