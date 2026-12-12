import { useEffect, useMemo, useRef, useState } from 'react'
import { useT, type Key } from '@/i18n'
import { FilterSidebar } from '@/components/FilterSidebar'
import { SortSelect } from '@/components/SortSelect'
import { PosterCard } from '@/components/PosterCard'
import { useDiscover } from '@/hooks/useDiscover'
import { useInfiniteScroll } from '@/hooks/useInfiniteScroll'
import { useSearchSuggestions } from '@/hooks/useSearchSuggestions'
import { poster } from '@/lib/img'
import type { DiscoverFilters, Genre, Keyword, SortOption, TmdbItem, VodItem } from '@shared/types'
import { useTmdbAtProvider } from '@/hooks/useTmdbAtProvider'
import { entryKey, hitKey } from '@/lib/tmdbAtProvider'
import { searchCatalogue, searchableNames } from '@/lib/catalogueSearch'
import { useProviderPosters } from '@/hooks/useProviderPosters'
import type { ProviderIndex } from '@/lib/providerIndex'

/* Every option is a TMDB discover sort. */
const SORTS: { value: SortOption; key: Key }[] = [
  { value: 'popularity.desc', key: 'filter.sort.popularity' },
  { value: 'vote_average.desc', key: 'filter.sort.score' },
  { value: 'primary_release_date.desc', key: 'filter.sort.newest' },
  { value: 'revenue.desc', key: 'filter.sort.rating' },
  { value: 'title.asc', key: 'filter.sort.title' }
]

/* The Discover grid has no local name matches of its own to keep apart. */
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
  onOpenPerson
}: SearchPageProps): React.JSX.Element {
  const t = useT()
  const [text, setText] = useState(filters.query)
  const suggestions = useSearchSuggestions(text)
  const discover = useDiscover(filters)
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
    return kind ? found.filter((item) => item.kind === kind) : found
  }, [names, filters.query, filters.kind])
  const listed = useMemo(() => new Set(ownMatches.map(entryKey)), [ownMatches])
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

  const addKeyword = (keyword: Keyword): void => {
    if (filters.keywordIds.includes(keyword.id)) return
    onChange({ keywordIds: [...filters.keywordIds, keyword.id], query: '', page: 1 })
    setText('')
  }

  return (
    <main className="shell flex gap-8 px-[var(--pad)]">
      <FilterSidebar
        filters={filters}
        genres={genres}
        filteredLocally={discover.filteredLocally}
        searching={searching}
        onChange={onChange}
        onReset={onReset}
      />

      <div className="min-w-0 flex-1 pt-6 pb-24">
        <div className="flex items-center gap-3.5">
          <h1 className="text-[clamp(26px,3.4vw,38px)] font-extrabold">{t('search.title')}</h1>
          {!searching && !discover.loading ? (
            <span className="text-[14px] text-tx2">{t('filter.resultCount', { n: visible.length })}</span>
          ) : null}
          {searching ? null : (
            <span className="ml-auto">
              <SortSelect value={filters.sort} options={SORTS} onChange={(sort) => onChange({ sort })} />
            </span>
          )}
        </div>

        <label className="mt-4 block">
          <span className="sr-only">{t('search.srLabel')}</span>
          <div className="flex h-12 items-center gap-3 rounded-[14px] border border-line bg-surf px-4 focus-within:border-acc/50">
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              className="shrink-0 text-tx3"
              aria-hidden="true"
            >
              <circle cx="11" cy="11" r="7" />
              <path d="M16.5 16.5 21 21" />
            </svg>
            <input
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={t('search.placeholder')}
              className="h-full flex-1 bg-transparent text-[15px] outline-none placeholder:text-tx3"
            />
            {text ? (
              <button type="button" onClick={() => setText('')} aria-label={t('search.clear')} className="text-tx3 hover:text-tx">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                  <path d="M6 6l12 12M18 6L6 18" />
                </svg>
              </button>
            ) : null}
          </div>
        </label>

        {suggestions.keywords.length > 0 ? (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className="mono text-[10px] tracking-[0.12em] text-tx3 uppercase">{t('search.byKeyword')}</span>
            {suggestions.keywords.map((keyword) => (
              <button
                key={keyword.id}
                type="button"
                onClick={() => addKeyword(keyword)}
                className="rounded-full border border-acc/35 bg-acc/10 px-3 py-1 text-[12.5px] text-acc hover:bg-acc/20"
              >
                {keyword.name}
              </button>
            ))}
          </div>
        ) : null}

        {suggestions.people.length > 0 && !filters.person ? (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className="mono text-[10px] tracking-[0.12em] text-tx3 uppercase">{t('search.byPerson')}</span>
            {suggestions.people.map((person) => (
              <button
                key={person.id}
                type="button"
                onClick={() => onOpenPerson({ id: person.id, name: person.name })}
                title={person.known || undefined}
                className="flex items-center gap-2 rounded-full border border-line bg-white/6 py-1 pr-3 pl-1 text-[12.5px] hover:border-acc/45"
              >
                {person.profile ? (
                  <img src={person.profile} alt="" loading="lazy" className="h-6 w-6 rounded-full object-cover" />
                ) : (
                  <span className="grid h-6 w-6 place-items-center rounded-full bg-surf2 text-[10px] text-tx3">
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
            <span className="mono text-[10px] tracking-[0.12em] text-tx3 uppercase">Oyuncu</span>

            {/* The name travels in the filter, so the chip says who rather than which id. */}

            <button
              type="button"

              onClick={() => onChange({ person: null, page: 1 })}

              className="flex items-center gap-1.5 rounded-full border border-acc bg-acc/15 px-3 py-1 text-[12px] font-bold text-acc"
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
            <span className="mono text-[10px] tracking-[0.12em] text-tx3 uppercase">{t('search.topics')}</span>
            {filters.keywordIds.map((id) => (
              <button
                key={id}
                type="button"
                onClick={() => onChange({ keywordIds: filters.keywordIds.filter((k) => k !== id), page: 1 })}
                className="flex items-center gap-1.5 rounded-full border border-acc bg-acc/15 px-3 py-1 text-[12.5px] text-acc"
              >
                #{id}
                <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden="true">
                  <path d="M6 6l12 12M18 6L6 18" />
                </svg>
              </button>
            ))}
          </div>
        ) : null}

        {searching ? (
          <>
            <p className="mono mt-6 text-[11px] tracking-[0.1em] text-tx3 uppercase">{t('filter.resultCount', { n: found.length })}</p>
            {found.length === 0 ? (
              <p className="mt-4 text-[14px] text-tx3">{t('search.none')}</p>
            ) : (
              <>
                <div className="mt-4 grid grid-cols-[repeat(auto-fill,minmax(136px,1fr))] gap-4 lg:gap-5">
                  {found.slice(0, shownFound).map((item) => (
                    <PosterCard
                      key={entryKey(item)}
                      title={item.name}
                      image={
                        poster(foundPosters.paths.get(entryKey(item))) ?? (foundPosters.resolved.has(entryKey(item)) ? item.cover : null)
                      }
                      rating={item.rating}
                      meta={item.group}
                      layout="grid"
                      onOpen={() => onOpenVod(item)}
                    />
                  ))}
                </div>
                {found.length > shownFound ? (
                  <div className="mt-6 flex justify-center">
                    <button
                      type="button"
                      onClick={() => setShownFound((n) => n + FOUND_PAGE)}
                      className="rounded-[10px] border border-line bg-white/10 px-4 py-2 text-[13px] font-bold hover:bg-white/14"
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
              <p className="mt-6 text-[13px] text-live">{discover.error}</p>
            ) : discover.loading ? (
              <p className="mono mt-6 text-[12px] tracking-[0.12em] text-acc uppercase">{t('search.loading')}</p>
            ) : visible.length === 0 ? (
              <p className="mt-6 text-[14px] text-tx3">{t('search.none')}</p>
            ) : (
              <>
                <div className="mt-6 grid grid-cols-[repeat(auto-fill,minmax(136px,1fr))] gap-4 lg:gap-5">
                  {visible.map((item) => (
                    <PosterCard
                      key={`${item.kind}-${item.id}`}
                      title={item.title}
                      image={poster(item.poster)}
                      rating={item.rating}
                      meta={item.year}
                      layout="grid"
                      onOpen={() => onOpenItem(item)}
                    />
                  ))}
                </div>

                <div ref={sentinelRef} className="h-px" aria-hidden="true" />
                {discover.loadingMore ? (
                  <p className="mono mt-6 text-center text-[11.5px] tracking-[0.12em] text-acc uppercase">{t('search.loading')}</p>
                ) : stalled && discover.canLoadMore ? (
                  <div className="mt-6 flex justify-center">
                    <button
                      type="button"
                      onClick={() => {
                        setIdleLoads(0)
                        countAtLoad.current = visible.length
                        discover.loadMore()
                      }}
                      className="rounded-[10px] border border-line bg-white/10 px-4 py-2 text-[13px] font-bold hover:bg-white/14"
                    >
                      {t('search.more')}
                    </button>
                  </div>
                ) : !discover.canLoadMore ? (
                  <p className="mono mt-6 text-center text-[11px] text-tx3">listenin sonu</p>
                ) : null}
              </>
            )}
          </>
        )}
      </div>
    </main>
  )
}
