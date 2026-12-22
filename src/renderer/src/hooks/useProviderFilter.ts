import { useDeferredValue, useMemo, useState } from 'react'
import { norm } from '@/lib/match'
import {
  ADULT,
  DEFAULT_SORT,
  budgetProgress,
  countryFacets,
  genreFacets,
  genreNames,
  genreProgress,
  sortTitles,
  titleGenres,
  titleYear,
  type BrowseKind,
  type BrowseSort,
  type Category,
  type Facet,
  type LookupProgress
} from '@/lib/browseFilter'
import type { FactsByTitle } from '@/lib/catalogueFacts'
import { countTitles, onePerTitle, type TitleGroups } from '@/lib/titleGroups'
import { ALL_YEARS, isInYears, isNarrowed, yearBounds, type YearBounds, type YearRange } from '@/lib/yearRange'
import type { Genre, VodItem } from '@shared/types'

export interface ProviderFilter {
  countries: Facet<string>[]
  genres: Facet<number>[]
  /** Genre names by TMDB id, as the page files its titles. */
  names: ReadonlyMap<number, string>
  /** How many adult titles the choices leave; 0 hides their choice, which asks the over-18 question. */
  adultCount: number
  /** How many titles the choices leave with no genre chosen, those TMDB does not know among them. */
  allCount: number
  country: string | null
  category: Category | null
  years: YearRange
  /** The oldest and newest year on the page; null when there is nothing to narrow. */
  bounds: YearBounds | null
  query: string
  sort: BrowseSort
  /** A country, a genre or a run of years is chosen. */
  isFiltered: boolean
  /** One card per title, as far as the page is drawn. */
  visible: VodItem[]
  /** How many titles the choices and the typed search leave. */
  total: number
  /** Everything the page scope and the choices allow, before the typed search narrows it. */
  pool: VodItem[]
  /** Every entry the typed search matched by name, beyond the page shown. */
  matched: VodItem[]
  /** The page's entries as its bento may show them: without adult ones while they are hidden. */
  shown: VodItem[]
  /** How many titles those are. */
  shownCount: number
  genresKnown: LookupProgress
  budgetsKnown: LookupProgress
  setCountry: (value: string | null) => void
  setCategory: (value: Category | null) => void
  setYears: (value: YearRange) => void
  setQuery: (value: string) => void
  setSort: (value: BrowseSort) => void
  showMore: () => void
  reset: () => void
}

interface ProviderFilterOptions {
  kind: BrowseKind
  /**
   * The provider categories a platform's page was opened for. They scope what the page can show at all; the choices
   * narrow within them.
   */
  scope: string[] | null
  facts: FactsByTitle
  /** Every number and every card is a title, whose copies count and show once. */
  groups: TitleGroups
  genres: readonly Genre[]
  /** Until the viewer says they are over 18: adult titles are in no list, and only their own choice leads to them. */
  hideAdult: boolean
  locale: string
}

const PAGE_SIZE = 120

const NO_FACTS: FactsByTitle = new Map()

/**
 * What a Films, Series or platform page lists: TMDB's genres, the provider's countries, a run of years, an order and
 * a typed search over the provider's titles, with a render cap, because the list runs to thousands of titles. The
 * choices are gone through copy by copy, so that a film is found by the country of any of them.
 */
export function useProviderFilter(items: VodItem[], { kind, scope, facts, groups, genres, hideAdult, locale }: ProviderFilterOptions): ProviderFilter {
  const [country, setCountry] = useState<string | null>(null)
  const [category, setCategory] = useState<Category | null>(null)
  const [years, setYears] = useState<YearRange>(ALL_YEARS)
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState<BrowseSort>(DEFAULT_SORT)
  const [limit, setLimit] = useState(PAGE_SIZE)
  /* The slider's handles move at once and the list follows, as thousands of titles are gone through a year at a time. */
  const chosenYears = useDeferredValue(years)

  const collator = useMemo(() => new Intl.Collator(locale, { numeric: true }), [locale])
  const names = useMemo(() => genreNames(genres, kind), [genres, kind])
  const thisYear = new Date().getFullYear()

  const scopeKey = scope?.join('|')
  const scoped = useMemo(() => {
    if (!scope) return items
    const allowed = new Set(scope)
    return items.filter((item) => allowed.has(item.group))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, scopeKey])

  /* Only an order by budget goes by the facts, so that the others are not sorted again with every title looked up. */
  const sortFacts = sort.field === 'budget' ? facts : NO_FACTS
  const ordered = useMemo(() => sortTitles(scoped, sort, { facts: sortFacts, collator }), [scoped, sort, sortFacts, collator])

  const adults = useMemo(() => ordered.filter((item) => item.adult), [ordered])
  const shown = useMemo(() => (hideAdult ? ordered.filter((item) => !item.adult) : ordered), [ordered, hideAdult])
  /* "Onayı kaldır" while the adult titles are listed takes them away with it. */
  const openCategory = category === ADULT && hideAdult ? null : category

  const bounds = useMemo(() => yearBounds(shown.map((item) => titleYear(item, facts, thisYear))), [shown, facts, thisYear])

  /* Each list of choices counts what the other choices leave, so that a number says what choosing it would show. */
  const choices = useMemo(() => {
    const isInCountry = (item: VodItem): boolean => country === null || item.country === country
    const isInRange = (item: VodItem): boolean =>
      !isNarrowed(chosenYears) || isInYears(titleYear(item, facts, thisYear), chosenYears)
    const inYears = shown.filter(isInRange)
    const adultInYears = adults.filter(isInRange)
    const ofCategory = (titles: VodItem[], adultTitles: VodItem[]): VodItem[] => {
      if (openCategory === null) return titles
      if (openCategory === ADULT) return adultTitles
      return titles.filter((item) => titleGenres(item, facts, kind).includes(openCategory))
    }
    const inBoth = inYears.filter(isInCountry)
    const adultInBoth = adultInYears.filter(isInCountry)
    return {
      countries: countryFacets(ofCategory(inYears, adultInYears), groups, { chosen: country, collator }),
      genres: genreFacets(inBoth, facts, groups, { kind, names, chosen: openCategory, collator }),
      adultCount: countTitles(adultInBoth, groups),
      allCount: countTitles(inBoth, groups),
      pool: ofCategory(inBoth, adultInBoth)
    }
  }, [shown, adults, facts, groups, kind, names, country, openCategory, chosenYears, thisYear, collator])

  const { pool } = choices
  const matched = useMemo(() => {
    const needle = norm(query)
    return needle ? pool.filter((item) => norm(item.name).includes(needle)) : pool
  }, [pool, query])
  const titles = useMemo(() => onePerTitle(matched, groups), [matched, groups])
  const shownCount = useMemo(() => countTitles(shown, groups), [shown, groups])

  const genresKnown = useMemo(() => genreProgress(shown, facts), [shown, facts])
  const budgetsKnown = useMemo(() => budgetProgress(shown, facts), [shown, facts])

  /* A new choice starts at the top of its own list. */
  const change =
    <Value>(set: (value: Value) => void) =>
    (value: Value): void => {
      set(value)
      setLimit(PAGE_SIZE)
    }

  return {
    ...choices,
    names,
    country,
    category: openCategory,
    years,
    bounds,
    query,
    sort,
    isFiltered: country !== null || openCategory !== null || isNarrowed(years),
    visible: titles.slice(0, limit),
    total: titles.length,
    matched,
    shown,
    shownCount,
    genresKnown,
    budgetsKnown,
    setCountry: change(setCountry),
    setCategory: change(setCategory),
    setYears: change(setYears),
    setQuery: change(setQuery),
    setSort: change(setSort),
    showMore: () => setLimit((current) => current + PAGE_SIZE),
    reset: () => {
      setCountry(null)
      setCategory(null)
      setYears(ALL_YEARS)
      setQuery('')
      setSort(DEFAULT_SORT)
      setLimit(PAGE_SIZE)
    }
  }
}
