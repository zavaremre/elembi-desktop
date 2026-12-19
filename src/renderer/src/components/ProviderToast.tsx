import { useT } from '@/i18n'
import { NoticeCard } from './NoticeCard'
import type { ProviderStatus } from '@shared/types'

interface ProviderToastProps {
  status: ProviderStatus | null
  loading: boolean
  error: string | null
  /** Counts taken from the lists the page actually uses. */
  counts: { channels: number; movies: number; series: number }
  onRetry: () => void
  onOpenSettings: () => void
}

/**
 * The provider connection as a standing card, only while it needs the viewer: the first load (no catalogue yet) and
 * a failure. A working connection shows nothing here; its coming back is said once by useConnectionRestored, not on
 * every visit to the home page or reload of a list.
 */
export function ProviderToast({ status, loading, error, counts, onRetry, onOpenSettings }: ProviderToastProps): React.JSX.Element | null {
  const t = useT()
  const failed = Boolean(error) || (status !== null && !status.ok)
  const firstLoad = loading && !failed && counts.channels === 0
  if (!failed && !firstLoad) return null

  return (
    <div className="pointer-events-auto w-full">
      <NoticeCard
        icon={failed ? 'offline' : 'done'}
        busy={firstLoad}
        title={failed ? t('toast.failed') : t('toast.connecting')}
        message={<span className="line-clamp-2">{failed ? (error ?? status?.message ?? t('toast.unreachable')) : t('toast.fetching')}</span>}
        actions={
          failed
            ? [
                { label: t('common.retry'), onClick: onRetry },
                { label: t('toast.openSettings'), onClick: onOpenSettings }
              ]
            : []
        }
      />
    </div>
  )
}
