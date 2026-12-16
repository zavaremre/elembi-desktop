import { useT } from '@/i18n'
import { NoticeCard } from './NoticeCard'
import type { UpdateInfo } from '@shared/types'

interface UpdateToastProps {
  update: UpdateInfo
  onDismiss: () => void
  onInstall: () => void
}

/**
 * A newer release. When this copy has downloaded it, one press restarts into
 * it; where it cannot install itself (a .deb, the portable zip) the release
 * page opens in the browser instead.
 */
export function UpdateToast({ update, onDismiss, onInstall }: UpdateToastProps): React.JSX.Element {
  const t = useT()
  const ready = update.state === 'ready'

  return (
    <div className="pointer-events-auto w-[min(480px,100%)]">
      <NoticeCard
        icon="update"
        title={ready ? t('update.ready', { version: update.version }) : t('update.title', { version: update.version })}
        message={ready ? t('update.readyNote') : t('update.note')}
        actions={[
          ready
            ? { label: t('update.restart'), onClick: onInstall }
            : {
                label: t('update.download'),
                /* The main process sends outbound navigation to the system browser. */
                onClick: () => {
                  window.open(update.url, '_blank', 'noopener')
                  onDismiss()
                }
              }
        ]}
        onClose={onDismiss}
        closeLabel={t('update.later')}
      />
    </div>
  )
}
