import { useMemo, useState } from 'react'
import { norm } from '@/lib/match'
import { isNoticeGroup } from '@/lib/channels'

export type ProviderSort = 'number' | 'name' | 'newest' | 'rating'

export interface ProviderEntry {
  name: string
  group: string
  country: string | null
  num?: number
  added?: number
  rating?: number | null
}

export interface Facet {
  value: string
  count: number
}

export interface ProviderFilter<T> {
  countries: Facet[]
  categories: Facet[]
  country: string
  category: string
  query: string
  sort: ProviderSort
  visible: T[]
  total: number
  limit: number
  /** Everything the page scope, country and category allow, before the typed search narrows it. */
  pool: T[]
  /** Every entry the typed search matched by name, beyond the page shown. */
  matched: T[]
  setCountry: (value: string) => void
  setCategory: (value: string) => void
  setQuery: (value: string) => void
  setSort: (value: ProviderSort) => void
  showMore: () => void
  reset: () => void
}

const PAGE_SIZE = 120

const countFacets = (values: (string | null)[]): Facet[] => {
  const counts = new Map<string, number>()
  for (const value of values) {
    if (!value) continue
    counts.set(value, (counts.get(value) ?? 0) + 1)
  }
  return [...counts]
    .map(([value, count]) => ({ value, count }))
    .sort((a, b) => b.count - a.count || a.value.localeCompare(b.value, 'tr'))
}

/**
 * Country and category facets for the provider catalogue, plus text search and
 * a render cap, because the VOD list runs to thousands of entries.
 */
export function useProviderFilter<T extends ProviderEntry>(
  items: T[],
  defaultSort: ProviderSort,
  /**
   * Categories the page was opened for, from a platform card. They scope what
   * the page can show at all; the category control still narrows within them.
   */
  scope: string[] = []
): ProviderFilter<T> {
  const [country, setCountryState] = useState('')
  const [category, setCategoryState] = useState('')
  const [query, setQueryState] = useState('')
  const [sort, setSortState] = useState<ProviderSort>(defaultSort)
  const [limit, setLimit] = useState(PAGE_SIZE)

  const scoped = useMemo(() => {
    if (scope.length === 0) return items
    const allowed = new Set(scope)
    return items.filter((item) => allowed.has(item.group))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, scope.join('|')])

  const countries = useMemo(() => countFacets(scoped.map((i) => i.country)), [scoped])

  const inCountry = useMemo(
    () => (country ? scoped.filter((i) => i.country === country) : scoped),
    [scoped, country]
  )

  /* The provider's notice group ("info": its account details) is no category to browse. */
  const categories = useMemo(
    () => countFacets(inCountry.map((i) => i.group).filter((group) => !isNoticeGroup(group))),
    [inCountry]
  )

  const pool = useMemo(() => (category ? inCountry.filter((item) => item.group === category) : inCountry), [inCountry, category])

  const filtered = useMemo(() => {
    const needle = norm(query)
    const rows = needle ? pool.filter((item) => norm(item.name).includes(needle)) : pool

    const sorted = [...rows]
    if (sort === 'number') sorted.sort((a, b) => (a.num ?? 0) - (b.num ?? 0))
    else if (sort === 'name') sorted.sort((a, b) => a.name.localeCompare(b.name, 'tr'))
    else if (sort === 'newest') sorted.sort((a, b) => (b.added ?? 0) - (a.added ?? 0))
    else sorted.sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0))
    return sorted
  }, [pool, query, sort])

  return {
    countries,
    categories,
    country,
    category,
    query,
    sort,
    visible: filtered.slice(0, limit),
    total: filtered.length,
    limit,
    pool,
    matched: filtered,
    setCountry: (value) => {
      setCountryState(value)
      setCategoryState('')
      setLimit(PAGE_SIZE)
    },
    setCategory: (value) => {
      setCategoryState(value)
      setLimit(PAGE_SIZE)
    },
    setQuery: (value) => {
      setQueryState(value)
      setLimit(PAGE_SIZE)
    },
    setSort: (value) => {
      setSortState(value)
      setLimit(PAGE_SIZE)
    },
    showMore: () => setLimit((current) => current + PAGE_SIZE),
    reset: () => {
      setCountryState('')
      setCategoryState('')
      setQueryState('')
      setSortState(defaultSort)
      setLimit(PAGE_SIZE)
    }
  }
}
