import { useT, type Key } from '@/i18n'
import type { DiscoverFilters } from '@shared/types'

/** What the search page lists: titles of either kind, films, series, or people. */
export type SearchScope = DiscoverFilters['kind'] | 'person'

const SCOPES: { scope: SearchScope; key: Key }[] = [
  { scope: 'all', key: 'filter.kind.all' },
  { scope: 'movie', key: 'filter.kind.movie' },
  { scope: 'tv', key: 'filter.kind.tv' },
  { scope: 'person', key: 'filter.kind.person' }
]

interface SearchScopeChipsProps {
  scope: SearchScope
  onPick: (scope: SearchScope) => void
}

/**
 * Tümü · Film · Dizi · Oyuncu under the search field, typed search or not. Toggle buttons in a named group:
 * Tab reaches each, Enter or Space picks it, and a screen reader hears which is on (aria-pressed).
 */
export function SearchScopeChips({ scope, onPick }: SearchScopeChipsProps): React.JSX.Element {
  const t = useT()
  return (
    <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label={t('filter.content')}>
      {SCOPES.map((option) => (
        <button key={option.scope} type="button" className="chip" aria-pressed={scope === option.scope} onClick={() => onPick(option.scope)}>
          {t(option.key)}
        </button>
      ))}
    </div>
  )
}
