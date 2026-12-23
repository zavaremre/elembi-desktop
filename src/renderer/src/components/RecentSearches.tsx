import { useT } from '@/i18n'
import { RemoveButton } from './RemoveButton'

interface RecentSearchesProps {
  queries: string[]
  onPick: (query: string) => void
  onRemove: (query: string) => void
  onClear: () => void
}

/**
 * "Son aramalar" on the search page while nothing is typed: the last searches as pills, one press away from being
 * made again, each with its own ✕. Nothing is drawn without any.
 */
export function RecentSearches({ queries, onPick, onRemove, onClear }: RecentSearchesProps): React.JSX.Element | null {
  const t = useT()
  if (queries.length === 0) return null

  return (
    <section className="recent-searches">
      <div className="recent-searches-head">
        <h2 className="section-title">{t('search.recent')}</h2>
        <button type="button" onClick={onClear} aria-label={t('search.clearHistory')} className="recent-searches-clear">
          {t('search.clearRecent')}
        </button>
      </div>
      <ul className="recent-searches-list">
        {queries.map((query) => (
          <li key={query} className="recent-search">
            <button type="button" onClick={() => onPick(query)} className="recent-search-query">
              {query}
            </button>
            <RemoveButton label={`${t('search.removeRecent')}: ${query}`} onRemove={() => onRemove(query)} />
          </li>
        ))}
      </ul>
    </section>
  )
}
