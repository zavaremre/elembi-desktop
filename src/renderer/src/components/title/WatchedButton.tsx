import { useT } from '@/i18n'

interface WatchedButtonProps {
  isWatched: boolean
  onToggle: () => void
}

/** "İzledim": the check beside the heart, white once the film counts as watched. */
export function WatchedButton({ isWatched, onToggle }: WatchedButtonProps): React.JSX.Element {
  const t = useT()
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={isWatched}
      aria-label={t('title.watched')}
      title={isWatched ? t('title.unwatch') : t('title.watched')}
      className="btn-icon is-large"
    >
      <svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="m5 12.5 4.5 4.5L19 7.5" />
      </svg>
    </button>
  )
}
