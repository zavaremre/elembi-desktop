import { useEffect, useState } from 'react'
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

const DISMISS_MS = 4500

/** Connection state as a toast on the notice card: visible while it matters, gone once it is fine. */
export function ProviderToast({
  status,
  loading,
  error,
  counts,
  onRetry,
  onOpenSettings
}: ProviderToastProps): React.JSX.Element | null {
  const t = useT()
  const nf = new Intl.NumberFormat(t('locale'))
  const failed = Boolean(error) || (status !== null && !status.ok)
  const connected = !loading && !failed && counts.channels > 0
  const [dismissed, setDismissed] = useState(false)

  /* A healthy connection needs a moment of confirmation, not a permanent strip. */
  useEffect(() => {
    if (!connected) return
    const timer = window.setTimeout(() => setDismissed(true), DISMISS_MS)
    return () => window.clearTimeout(timer)
  }, [connected])

  useEffect(() => {
    if (loading || failed) setDismissed(false)
  }, [loading, failed])

  if (dismissed || (!loading && !failed && !connected)) return null

  const detail = failed
    ? (error ?? status?.message ?? t('toast.unreachable'))
    : loading
      ? t('toast.fetching')
      : `${t('toast.counts', {
          channels: nf.format(counts.channels),
          movies: nf.format(counts.movies),
          series: nf.format(counts.series)
        })}${status?.user?.expires ? t('toast.expires', { date: status.user.expires }) : ''}`

  return (
    <div className="pointer-events-auto w-[min(480px,100%)]">
      <NoticeCard
        icon={failed ? 'offline' : 'done'}
        busy={loading}
        title={loading ? t('toast.connecting') : failed ? t('toast.failed') : t('toast.connected')}
        message={<span className="line-clamp-2">{detail}</span>}
        actions={
          failed
            ? [
                { label: t('common.retry'), onClick: onRetry },
                { label: t('toast.openSettings'), onClick: onOpenSettings }
              ]
            : []
        }
        onClose={failed ? undefined : () => setDismissed(true)}
        closeLabel={t('win.close')}
      />
    </div>
  )
}
