import { useT } from '@/i18n'

interface RemoveSearchButtonProps {
  query: string
  onRemove: (query: string) => void
}

/** The ✕ that takes one search out of the recent ones. */
export function RemoveSearchButton({ query, onRemove }: RemoveSearchButtonProps): React.JSX.Element {
  const t = useT()
  return (
    <button type="button" onClick={() => onRemove(query)} aria-label={`${t('search.removeRecent')}: ${query}`} className="recent-search-remove">
      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
        <path d="M6 6l12 12M18 6L6 18" />
      </svg>
    </button>
  )
}
