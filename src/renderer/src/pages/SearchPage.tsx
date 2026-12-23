import { useEffect, useMemo, useRef, useState } from 'react'
import { useT, type Key } from '@/i18n'
import { FilterSidebar } from '@/components/FilterSidebar'
import { NoticeCard } from '@/components/NoticeCard'
import { SideSheet } from '@/components/SideSheet'
import { PosterCard } from '@/components/PosterCard'
import { PeopleResults } from '@/components/PeopleResults'
import { SearchScopeChips, type SearchScope } from '@/components/SearchScopeChips'
import { useAsync } from '@/hooks/useAsync'
import { useDiscover } from '@/hooks/useDiscover'
import { useInfiniteScroll } from '@/hooks/useInfiniteScroll'
import { useSearchSuggestions } from '@/hooks/useSearchSuggestions'
import { useTitleGroups } from '@/hooks/useTitleGroups'
import { useTitleMeta } from '@/hooks/useTitleMeta'
import { chosenGenre } from '@/lib/chosenGenre'
import { poster } from '@/lib/img'
import type { DiscoverFilters, Genre, Keyword, SortOption, TmdbItem, VodItem } from '@shared/types'
import { useTmdbAtProvider } from '@/hooks/useTmdbAtProvider'
import { entryKey, hitKey } from '@/lib/tmdbAtProvider'
import { searchCatalogue, searchableNames } from '@/lib/catalogueSearch'
import { useProviderPosters } from '@/hooks/useProviderPosters'
import { onePerTitle } from '@/lib/titleGroups'
import type { ProviderIndex } from '@/lib/providerIndex'

/* Every option is a TMDB discover sort. */
const SORTS: { value: SortOption; key: Key }[] = [
  { value: 'popularity.desc', key: 'filter.sort.popularity' },
  { value: 'vote_average.desc', key: 'filter.sort.score' },
  { value: 'primary_release_date.desc', key: 'filter.sort.newest' },
  { value: 'revenue.desc', key: 'filter.sort.rating' },
  { value: 'title.asc', key: 'filter.sort.title' }
]

/** People offered beside a title search ("Oyuncu olarak ara"); the "Oyuncu" view lists every hit. */
const PERSON_SUGGESTIONS = 4

const NOTHING_LISTED: ReadonlySet<string> = new Set()

interface SearchPageProps {
  filters: DiscoverFilters
  genres: Genre[]
  isPlayable: (item: TmdbItem) => boolean
  /** The catalogue's title index, so a typed search also knows titles the panel names in Turkish. */
  providerIndex: ProviderIndex | null
  /** The panel's films and series: a typed search lists only these, as anything else cannot be played. */
  catalogue: VodItem[]
  onOpenVod: (item: VodItem) => void
  onChange: (patch: Partial<DiscoverFilters>) => void
  onReset: () => void
  onOpenItem: (item: TmdbItem) => void
  /** A name typed here opens that person's own page. */
  onOpenPerson: (person: { id: number; name: string }) => void
  /** A typed search that led to a title or a person, kept among the recent ones. */
  onRemember: (query: string) => void
}

const QUERY_DEBOUNCE_MS = 320
/** Pages in a row that may add nothing to the grid before loading waits for a click. */
const MAX_IDLE_LOADS = 2
/** Results of a typed search shown at a time. */
const FOUND_PAGE = 60

/** Search and browse page: free text plus the full TMDB discover filter set. */
export function SearchPage({
  filters,
  genres,
  isPlayable,
  providerIndex,
  catalogue,
  onOpenVod,
  onChange,
  onReset,
  onOpenItem,
  onOpenPerson,
  onRemember
}: SearchPageProps): React.JSX.Element {
  const t = useT()
  const metaOf = useTitleMeta(genres)
  const groups = useTitleGroups()
  const [sheetOpen, setSheetOpen] = useState(false)
  const [text, setText] = useState(filters.query)
  const suggestions = useSearchSuggestions(text)
  const peopleScope = filters.people === true
  const scope: SearchScope = peopleScope ? 'person' : filters.kind
  /* The chip is the page's own: TMDB's discover never sees it (useDiscover keys on the filters' text). */
  const { people: _people, ...discoverFilters } = filters
  const discover = useDiscover(discoverFilters)
  /* The week's faces for the "Oyuncu" view before a name is typed; the Home row has asked for them already. */
  const trendingPeople = useAsync(async () => (peopleScope ? window.elembi.tmdb.trendingPeople() : []), [peopleScope])
  /*
   * Pages fetched in a row that added nothing to the grid. With "provider only"
   * a page of TMDB results can hold nothing the panel carries, so the grid stays
   * short, the sentinel stays in view, and it fetched page after page while the
   * grid jumped with each one. After a few such pages it waits for a click.
   */
  const [idleLoads, setIdleLoads] = useState(0)
  const countAtLoad = useRef(0)
  const stalled = idleLoads >= MAX_IDLE_LOADS
  const loadMore = (): void => {
    setIdleLoads((idle) => (visibleCount.current === countAtLoad.current ? idle + 1 : 0))
    countAtLoad.current = visibleCount.current
    discover.loadMore()
  }
  const sentinelRef = useInfiniteScroll({
    onMore: loadMore,
    enabled: discover.canLoadMore && !discover.loadingMore && !discover.loading && !stalled
  })

  useEffect(() => {
    if (text === filters.query) return
    const timer = window.setTimeout(() => onChange({ query: text, page: 1 }), QUERY_DEBOUNCE_MS)
    return () => window.clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text])

  /*
   * A result's title is in the interface language, and the panel's is usually
   * Turkish: in English, "Room" was never found as the panel's "Oda". For a
   * typed search, TMDB's other names for the same results are matched too.
   */
  const searching = filters.query.trim().length > 0
  /*
   * A typed search lists only what the panel carries: a title found but not
   * playable is no use. The panel's own names come first, then what TMDB knows
   * by other names, the order the mobile app uses.
   */
  const names = useMemo(() => searchableNames(catalogue), [catalogue])
  const ownMatches = useMemo(() => {
    const kind = filters.kind === 'movie' ? 'vod' : filters.kind === 'tv' ? 'series' : null
    const found = searchCatalogue(names, filters.query)
    return onePerTitle(kind ? found.filter((item) => item.kind === kind) : found, groups)
  }, [names, filters.query, filters.kind, groups])
  const listed = useMemo(() => new Set(ownMatches.map(groups.keyOf)), [ownMatches, groups])
  const viaTmdb = useTmdbAtProvider(filters.query, providerIndex, searching ? listed : NOTHING_LISTED)
  const kindOk = (item: VodItem): boolean =>
    filters.kind === 'all' || (filters.kind === 'movie' ? item.kind === 'vod' : item.kind === 'series')
  const found = [...ownMatches, ...viaTmdb.items.filter(kindOk)]
  const [shownFound, setShownFound] = useState(FOUND_PAGE)
  useEffect(() => setShownFound(FOUND_PAGE), [filters.query, filters.kind])
  const foundPosters = useProviderPosters(found.slice(0, shownFound))
  const playable = (item: TmdbItem): boolean => isPlayable(item) || viaTmdb.byHit.has(hitKey(item.kind, item.id))
  /* Only what the provider carries: a title it does not have cannot be watched here. */
  const visible = discover.items.filter(playable)
  const visibleCount = useRef(visible.length)
  visibleCount.current = visible.length
  /* A new search or filter starts counting again. */
  const filterKey = JSON.stringify(filters)
  useEffect(() => {
    setIdleLoads(0)
    countAtLoad.current = 0
  }, [filterKey])

  const openPerson: SearchPageProps['onOpenPerson'] = (person) => {
    onRemember(text)
    onOpenPerson(person)
  }

  const addKeyword = (keyword: Keyword): void => {
    if (filters.keywordIds.includes(keyword.id)) return
    onChange({ keywordIds: [...filters.keywordIds, keyword.id], query: '', page: 1 })
    setText('')
  }

  const activeFilters =
    filters.genreIds.length +
    filters.keywordIds.length +
    (filters.kind !== 'all' ? 1 : 0) +
    (filters.yearFrom ? 1 : 0) +
    (filters.yearTo ? 1 : 0) +
    (filters.minRating ? 1 : 0) +
    (filters.language ? 1 : 0)

  return (
    <main className="shell px-[var(--pad)] pt-6 pb-24">
      <SideSheet
        open={sheetOpen}
        title={t('filter.sheet')}
        note={searching ? undefined : t('filter.resultCount', { n: visible.length })}
        onClose={() => setSheetOpen(false)}
        footer={
          <>
            <button type="button" onClick={() => setSheetOpen(false)} className="btn-primary flex-1">
              {t('filter.done')}
            </button>
            <button type="button" onClick={onReset} className="btn-glass">
              {t('filter.reset')}
            </button>
          </>
        }
      >
        {searching ? null : (
          <fieldset>
            <legend className="mb-2.5 text-14 font-semibold text-tx2">{t('filter.sort')}</legend>
            <div className="flex flex-wrap gap-2">
              {SORTS.map((option) => (
                <button key={option.value} type="button" aria-pressed={option.value === filters.sort} onClick={() => onChange({ sort: option.value })} className="chip">
                  {t(option.key)}
                </button>
              ))}
            </div>
          </fieldset>
        )}
        <FilterSidebar
          filters={filters}
          genres={genres}
          filteredLocally={discover.filteredLocally}
          searching={searching}
          onChange={onChange}
          onReset={onReset}
        />
      </SideSheet>

      <div className="min-w-0">
        <div className="flex items-baseline gap-4">
          <h1 className="page-title">{(peopleScope ? null : chosenGenre(filters, genres)?.name) ?? t('search.title')}</h1>
          {!searching && !discover.loading ? (
            <span className="text-14 font-medium text-tx3 tabular-nums">{t('filter.resultCount', { n: visible.length })}</span>
          ) : null}
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-3">
          <label className="relative flex h-[52px] min-w-[260px] flex-1 items-center">
            <span className="sr-only">{t('search.srLabel')}</span>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="pointer-events-none absolute left-5 text-tx3" aria-hidden="true">
              <circle cx="11" cy="11" r="7" />
              <path d="M20 20l-4-4" />
            </svg>
            <input
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={t('search.placeholder')}
              className="h-full w-full rounded-full border border-white/14 bg-surf2 pr-12 pl-14 text-16 font-medium text-tx placeholder:text-tx3 focus:border-white/50 focus:outline-none"
            />
            {text ? (
              <button type="button" onClick={() => setText('')} aria-label={t('search.clear')} className="absolute right-4 grid h-8 w-8 place-items-center rounded-full text-tx2 hover:bg-white/10 hover:text-tx">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                  <path d="M6 6l12 12M18 6L6 18" />
                </svg>
              </button>
            ) : null}
          </label>
          <button type="button" onClick={() => setSheetOpen(true)} aria-haspopup="dialog" className="btn-glass relative h-[52px] pl-5">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
              <path d="M4 6h16M7 12h10M10 18h4" />
            </svg>
            {t('browse.filter')}
            {activeFilters > 0 ? (
              <span className="grid h-5 min-w-5 place-items-center rounded-full bg-white px-1.5 text-12 font-bold text-ink tabular-nums">{activeFilters}</span>
            ) : null}
          </button>
        </div>

        <SearchScopeChips
          scope={scope}
          onPick={(next) =>
            next === 'person'
              ? onChange({ people: true })
              : onChange({ kind: next, genreIds: next === filters.kind ? filters.genreIds : [], people: false })
          }
        />

        {peopleScope ? null : suggestions.keywords.length > 0 ? (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className="text-14 font-semibold text-tx3">{t('search.byKeyword')}</span>
            {suggestions.keywords.map((keyword) => (
              <button
                key={keyword.id}
                type="button"
                onClick={() => addKeyword(keyword)}
                className="chip h-8 text-14"
              >
                {keyword.name}
              </button>
            ))}
          </div>
        ) : null}

        {suggestions.people.length > 0 && !filters.person && !peopleScope ? (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className="text-14 font-semibold text-tx3">{t('search.byPerson')}</span>
            {suggestions.people.slice(0, PERSON_SUGGESTIONS).map((person) => (
              <button
                key={person.id}
                type="button"
                onClick={() => openPerson({ id: person.id, name: person.name })}
                title={person.known || undefined}
                className="chip h-8 pr-3.5 pl-1 text-14"
              >
                {person.profile ? (
                  <img src={person.profile} alt="" loading="lazy" className="h-6 w-6 rounded-full object-cover" />
                ) : (
                  <span className="grid h-6 w-6 place-items-center rounded-full bg-surf2 text-12 text-tx3">
                    {person.name.slice(0, 1)}
                  </span>
                )}
                {person.name}
              </button>
            ))}
          </div>
        ) : null}

        {filters.person ? (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className="text-14 font-semibold text-tx3">{t('search.person')}</span>

            {/* The name travels in the filter, so the chip says who rather than which id. */}

            <button
              type="button"

              onClick={() => onChange({ person: null, page: 1 })}

              className="chip is-on h-8 text-14"
            >
              {filters.person.name}

              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" aria-hidden="true">
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>
          </div>
        ) : null}

        {filters.keywordIds.length > 0 ? (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className="text-14 font-semibold text-tx3">{t('search.topics')}</span>
            {filters.keywordIds.map((id) => (
              <button
                key={id}
                type="button"
                onClick={() => onChange({ keywordIds: filters.keywordIds.filter((k) => k !== id), page: 1 })}
                className="chip is-on h-8 text-14"
              >
                #{id}
                <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden="true">
                  <path d="M6 6l12 12M18 6L6 18" />
                </svg>
              </button>
            ))}
          </div>
        ) : null}

        {peopleScope ? (
          <PeopleResults
            searching={searching}
            hits={suggestions.people}
            trending={trendingPeople}
            onOpenPerson={openPerson}
          />
        ) : searching ? (
          <>
            <p className="mt-7 text-14 font-medium text-tx3">{t('filter.resultCount', { n: found.length })}</p>
            {found.length === 0 ? (
              <p className="mt-4 text-14 font-medium text-tx3">{t('search.none')}</p>
            ) : (
              <>
                <div className="mt-4 grid grid-cols-[repeat(var(--posters),minmax(0,1fr))] gap-x-[var(--rail-gap)] gap-y-[calc(var(--u)*40)]">
                  {found.slice(0, shownFound).map((item) => (
                    <PosterCard
                      key={entryKey(item)}
                      title={item.name}
                      image={
                        poster(foundPosters.paths.get(entryKey(item))) ?? (foundPosters.resolved.has(entryKey(item)) ? item.cover : null)
                      }
                      kind={item.kind}
                      pending={!foundPosters.resolved.has(entryKey(item))}
                      rating={item.rating}
                      meta={metaOf(item)}
                      layout="grid"
                      onOpen={() => {
                        onRemember(filters.query)
                        onOpenVod(item)
                      }}
                    />
                  ))}
                </div>
                {found.length > shownFound ? (
                  <div className="mt-6 flex justify-center">
                    <button
                      type="button"
                      onClick={() => setShownFound((n) => n + FOUND_PAGE)}
                      className="btn-glass"
                    >
                      {t('search.more')}
                    </button>
                  </div>
                ) : null}
              </>
            )}
          </>
        ) : (
          <>
            {discover.error ? (
              <div className="mt-[8vh]">
                <NoticeCard layout="stacked" icon="alert" title={t('search.errorTitle')} message={discover.error} />
              </div>
            ) : discover.loading ? (
              <p className="mt-6 text-14 font-medium text-tx3">{t('search.loading')}</p>
            ) : visible.length === 0 ? (
              <p className="mt-6 text-14 font-medium text-tx3">{t('search.none')}</p>
            ) : (
              <>
                <div className="mt-6 grid grid-cols-[repeat(var(--posters),minmax(0,1fr))] gap-x-[var(--rail-gap)] gap-y-[calc(var(--u)*40)]">
                  {visible.map((item) => (
                    <PosterCard
                      key={`${item.kind}-${item.id}`}
                      title={item.title}
                      image={poster(item.poster)}
                      kind={item.kind}
                      rating={item.rating}
                      meta={item.year}
                      layout="grid"
                      onOpen={() => onOpenItem(item)}
                    />
                  ))}
                </div>

                <div ref={sentinelRef} className="h-px" aria-hidden="true" />
                {discover.loadingMore ? (
                  <p className="mt-8 text-center text-14 font-medium text-tx3">{t('search.loading')}</p>
                ) : stalled && discover.canLoadMore ? (
                  <div className="mt-6 flex justify-center">
                    <button
                      type="button"
                      onClick={() => {
                        setIdleLoads(0)
                        countAtLoad.current = visible.length
                        discover.loadMore()
                      }}
                      className="btn-glass"
                    >
                      {t('search.more')}
                    </button>
                  </div>
                ) : !discover.canLoadMore ? (
                  <p className="mt-8 text-center text-14 font-medium text-tx3">{t('browse.end')}</p>
                ) : null}
              </>
            )}
          </>
        )}
      </div>
    </main>
  )
}
