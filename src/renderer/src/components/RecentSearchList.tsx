import { useT } from '@/i18n'
import { RemoveButton } from './RemoveButton'

interface RecentSearchListProps {
  queries: string[]
  /** The row the arrow keys are on. */
  cursor: number
  onCursor: (index: number) => void
  onPick: (query: string) => void
  onRemove: (query: string) => void
  onClear: () => void
}

/** The last searches in the ⌘K palette while its field is empty, moved through like its results. */
export function RecentSearchList({ queries, cursor, onCursor, onPick, onRemove, onClear }: RecentSearchListProps): React.JSX.Element {
  const t = useT()
  return (
    <>
      <div className="flex min-h-9 items-center justify-between pl-3">
        <h2 className="text-14 font-medium text-tx3">{t('search.recent')}</h2>
        <button type="button" onClick={onClear} aria-label={t('search.clearHistory')} className="recent-searches-clear">
          {t('search.clearRecent')}
        </button>
      </div>
      <ul>
        {queries.map((query, index) => (
          <li
            key={query}
            onMouseEnter={() => onCursor(index)}
            className={`flex h-11 items-center rounded-[14px] pr-1 ${index === cursor ? 'bg-white/10' : ''}`}
          >
            <button type="button" onClick={() => onPick(query)} className="flex h-full min-w-0 flex-1 items-center gap-3 rounded-[14px] pl-3 text-left">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" className="flex-none text-tx3" aria-hidden="true">
                <circle cx="12" cy="12" r="8.5" />
                <path d="M12 7.5V12l3 2" />
              </svg>
              <span className="truncate text-14 font-medium">{query}</span>
            </button>
            <RemoveButton label={`${t('search.removeRecent')}: ${query}`} onRemove={() => onRemove(query)} />
          </li>
        ))}
      </ul>
    </>
  )
}
