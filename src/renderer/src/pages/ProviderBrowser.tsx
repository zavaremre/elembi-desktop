import { useMemo, useRef, useState } from 'react'
import { BrowseTitle } from '@/components/BrowseTitle'
import { GenreChips } from '@/components/GenreChips'
import { useLang, useT, type Key } from '@/i18n'
import { PosterCard } from '@/components/PosterCard'
import { ProviderFilterSheet } from '@/components/ProviderFilterSheet'
import { TitleBento } from '@/components/TitleBento'
import { WeeklyTopTen } from '@/components/WeeklyTopTen'
import { useProviderPosters } from '@/hooks/useProviderPosters'
import { useAdultGate } from '@/hooks/useAdultGate'
import { useCatalogueFacts } from '@/hooks/useCatalogueFacts'
import { useHeld } from '@/hooks/useHeld'
import { useInfiniteScroll } from '@/hooks/useInfiniteScroll'
import { useProviderFilter } from '@/hooks/useProviderFilter'
import { useScrolledPast } from '@/hooks/useScrolledPast'
import { useTitleGroups } from '@/hooks/useTitleGroups'
import { useTmdbAtProvider } from '@/hooks/useTmdbAtProvider'
import { ADULT, filmCost, titleGenres, titleMeta, titleYear, type BrowseKind, type Category, type SortChoice, type SortField } from '@/lib/browseFilter'
import { budget } from '@/lib/fmt'
import { lookupNote, type LookupNote } from '@/lib/lookupNote'
import { buildProviderIndex } from '@/lib/providerIndex'
import type { BentoList } from '@/lib/bentoLists'
import { entryKey } from '@/lib/tmdbAtProvider'
import { poster } from '@/lib/img'
import { wordmarkFor } from '@/lib/wordmark'
import { tellsOrigins } from '@shared/origin'
import type { Genre, Progress, TmdbItem, VodItem } from '@shared/types'

interface ProviderBrowserProps {
  title: string
  /** Films, series, or a platform's both. */
  kind: BrowseKind
  items: VodItem[]
  /** TMDB's genres in the interface language. */
  genres: readonly Genre[]
  /* A failed or held catalogue with nothing to show is App's one notice in place of the page (PageProblem). */
  loading: boolean
  onPlayVod: (item: VodItem) => void
  /** Opens scoped to a platform's categories, as the platform cards do. */
  categories?: string[]
  /** The bento's sources; without them (a platform's page) the page has no bento. */
  bento?: {
    talked: TmdbItem[]
    /** The week's top ten under it (bentoLists weeklyTop). */
    topTen: { items: TmdbItem[]; loading: boolean }
    topRated: TmdbItem[]
    progress: Progress[]
    loading: boolean
    onPlay: (item: VodItem) => void
    onOpenTmdb: (item: TmdbItem) => void
    /** Opens the list a many-title tile previews, on its own page. */
    onOpenList: (list: BentoList) => void
  }
}

const SORTS: readonly SortField[] = ['added', 'score', 'name']
/* TMDB gives a budget for films only. */
const FILM_SORTS: readonly SortField[] = [...SORTS, 'budget']

const PAGE_TEXT = {
  vod: { count: 'browse.countMovies', all: 'browse.allMovies' },
  series: { count: 'browse.countSeries', all: 'browse.allSeries' },
  both: { count: 'common.count.items', all: 'browse.allTitles' }
} as const

const GENRE_NOTES: Record<LookupNote['state'], Key> = { active: 'browse.genresPreparing', paused: 'browse.genresPaused' }
const BUDGET_NOTES: Record<LookupNote['state'], Key> = { active: 'browse.budgetsPreparing', paused: 'browse.budgetsPaused' }
const ORIGIN_NOTES: Record<LookupNote['state'], Key> = { active: 'browse.originsPreparing', paused: 'browse.originsPaused' }

/** The provider's films, series or one platform's titles, by TMDB's genres, the origin, the years, the country and a search. */
export function ProviderBrowser({ title, kind, items, genres, loading, onPlayVod, categories, bento }: ProviderBrowserProps): React.JSX.Element {
  const t = useT()
  const lang = useLang()
  const [sheetOpen, setSheetOpen] = useState(false)
  const gridTop = useRef<HTMLDivElement>(null)
  const adult = useAdultGate()
  const { facts, state } = useCatalogueFacts()
  /* Titles looked up while the viewer is down in the grid join it once they are back at its top, not under the pointer. */
  const isDownInGrid = useScrolledPast(gridTop)
  const listFacts = useHeld(facts, isDownInGrid)
  const groups = useHeld(useTitleGroups(), isDownInGrid)
  const filter = useProviderFilter(items, {
    kind,
    scope: categories ?? null,
    facts: listFacts,
    groups,
    genres,
    hideAdult: !adult.confirmed,
    hasOrigins: state !== 'off' && tellsOrigins(lang),
    locale: t('locale')
  })
  /* The adult titles are opened only after the over-18 question; "Hayır" leaves the choice as it was. */
  const handleCategory = (value: Category | null): void => {
    if (value === ADULT) adult.request(() => filter.setCategory(ADULT))
    else filter.setCategory(value)
  }
  const handleSort = (sort: SortChoice): void => {
    filter.setSort(sort)
    if (sort?.field !== 'budget') return
    window.elembi.art.wantBudgets().catch((error: unknown) => {
      console.warn('[facts] budgets not asked for:', error instanceof Error ? error.message : error)
    })
  }
  const noteText = (note: LookupNote | null, keys: Record<LookupNote['state'], Key>): string | null => {
    if (!note) return null
    return note.state === 'active' ? t(keys.active, { n: note.percent }) : t(keys.paused)
  }
  const genreNote = noteText(lookupNote(state, filter.genresKnown), GENRE_NOTES)
  const isByBudget = filter.sort?.field === 'budget'
  const budgetNote = isByBudget ? noteText(lookupNote(state, filter.budgetsKnown), BUDGET_NOTES) : null
  const originNote = noteText(lookupNote(state, filter.originsKnown), ORIGIN_NOTES)
  const note = budgetNote ?? (filter.origin ? originNote : null) ?? genreNote
  /*
   * A typed title is also looked up on TMDB, by every name it knows the title
   * by, within what the page and its filters allow: "room" finds the panel's
   * "Oda". Indexed only while searching, as the pool runs to thousands.
   */
  const searching = filter.query.trim().length > 0
  const titleIndex = useMemo(() => (searching ? buildProviderIndex(filter.pool) : null), [searching, filter.pool])
  const listed = useMemo(() => new Set(filter.matched.map(groups.keyOf)), [filter.matched, groups])
  const viaTmdb = useTmdbAtProvider(searching ? filter.query : '', titleIndex, listed)
  const hasMore = filter.visible.length < filter.total
  /* After every name match, so what the panel itself calls the title still comes first. */
  const visible = [...filter.visible, ...(hasMore ? [] : viaTmdb.items)]
  const tmdbPosters = useProviderPosters(visible)
  /* Nothing until the lookup answers, so the card never swaps artwork. */
  const artworkFor = (key: string, cover: string | null): string | null =>
    poster(tmdbPosters.paths.get(key)) ?? (tmdbPosters.resolved.has(key) ? cover : null)
  const thisYear = new Date().getFullYear()
  const metaFor = (item: VodItem): string | null =>
    titleMeta(
      titleYear(item, facts, thisYear),
      titleGenres(item, facts, kind)
        .map((id) => filter.names.get(id))
        .find(Boolean)
    )
  /* By the facts the list is ordered by: a figure that came in since would stand among the unknown ones. */
  const costFor = (item: VodItem): string | null => {
    const cost = filmCost(item, listFacts)
    if (cost === null) return null
    return cost === 'unknown' ? t('budget.unknown') : budget(cost, t)
  }
  const sentinelRef = useInfiniteScroll({ onMore: filter.showMore, enabled: hasMore && !loading, drawn: filter.visible.length })

  const [searchOpen, setSearchOpen] = useState(false)
  const toGrid = (): void => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    gridTop.current?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' })
  }
  const text = PAGE_TEXT[kind]
  const hasChoices = state !== 'off' || filter.genres.length > 0 || filter.adultCount > 0

  return (
    <main className="shell pt-[calc(var(--u)*16)] pb-[calc(var(--u)*96)]">
      <BrowseTitle
        title={title}
        mark={categories ? wordmarkFor(categories) : null}
        count={loading ? null : t(text.count, { n: filter.shownCount.toLocaleString(t('locale')) })}
      />

      {bento ? (
        <div className="mt-[calc(var(--u)*26)]">
          <TitleBento
            items={filter.shown}
            series={kind === 'series'}
            talked={bento.talked}
            topRated={bento.topRated}
            progress={bento.progress}
            loading={loading || bento.loading}
            onOpenVod={onPlayVod}
            onPlayVod={bento.onPlay}
            onOpenTmdb={bento.onOpenTmdb}
            onOpenList={bento.onOpenList}
            onAll={toGrid}
          />
          <WeeklyTopTen items={bento.topTen.items} loading={loading || bento.topTen.loading} onOpen={bento.onOpenTmdb} />
        </div>
      ) : null}

      <div ref={gridTop} className={`flex scroll-mt-[calc(var(--u)*24)] items-center gap-[calc(var(--u)*12)] px-[var(--pad)] ${bento ? 'mt-[calc(var(--u)*48)]' : 'mt-[calc(var(--u)*28)]'}`}>
        <div className="mr-auto flex min-w-0 items-baseline gap-[calc(var(--u)*16)]">
          <h2 className="section-title whitespace-nowrap">{t(text.all)}</h2>
          {note ? <span className="section-meta min-w-0">{note}</span> : null}
        </div>
        {/* "Search titles" as on the TV; here it opens a field in its place, which searches this page. */}
        {searchOpen || filter.query ? (
          <label className="relative flex h-[max(38px,calc(var(--u)*60))] w-[min(calc(var(--u)*460),100%)] items-center">
            <span className="sr-only">{t('browse.searchTitle')}</span>
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="pointer-events-none absolute left-[calc(var(--u)*22)] text-white/70" aria-hidden="true">
              <circle cx="11" cy="11" r="6.5" />
              <path d="m16 16 4.5 4.5" />
            </svg>
            <input
              autoFocus
              value={filter.query}
              onChange={(e) => filter.setQuery(e.target.value)}
              onBlur={() => setSearchOpen(false)}
              placeholder={t('browse.searchTitle')}
              className="h-full w-full rounded-full border border-white/30 bg-white/12 pr-12 pl-[calc(var(--u)*22+26px)] text-16 font-medium text-tx placeholder:text-white/55 focus:border-white focus:outline-none"
            />
            {filter.query ? (
              <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => filter.setQuery('')} aria-label={t('search.clear')} className="absolute right-3 grid h-8 w-8 place-items-center rounded-full text-white/70 hover:bg-white/10 hover:text-tx">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                  <path d="M6 6l12 12M18 6L6 18" />
                </svg>
              </button>
            ) : null}
          </label>
        ) : (
          <button type="button" onClick={() => setSearchOpen(true)} className="btn-glass">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <circle cx="11" cy="11" r="6.5" />
              <path d="m16 16 4.5 4.5" />
            </svg>
            {t('browse.searchTitle')}
          </button>
        )}
        <button type="button" onClick={() => setSheetOpen(true)} aria-haspopup="dialog" className="btn-glass relative">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <path d="M4 7h16M7 12h10M10 17h4" />
          </svg>
          {t('browse.filter')}
          {filter.isFiltered ? <i className="absolute top-2 right-3 h-2 w-2 rounded-full bg-live" aria-hidden="true" /> : null}
        </button>
      </div>

      {/* Drawn before the first genre is known, so that the grid does not move down when it is. */}
      {loading || !hasChoices ? null : (
        <div className="mt-[calc(var(--u)*24)] flex px-[var(--pad)]">
          <GenreChips
            genres={filter.genres}
            allCount={filter.allCount}
            adultCount={filter.adultCount}
            value={filter.category}
            countKey={text.count}
            onSelect={handleCategory}
          />
        </div>
      )}

      <ProviderFilterSheet
        open={sheetOpen}
        filter={filter}
        sorts={kind === 'vod' && state !== 'off' ? FILM_SORTS : SORTS}
        sortNote={budgetNote}
        genreNote={genreNote}
        originNote={originNote}
        onSort={handleSort}
        onCategory={handleCategory}
        onClose={() => setSheetOpen(false)}
      />

      <div className="px-[var(--pad)]">
        {loading ? (
          <p className="mt-6 text-14 font-medium text-tx3">{t('search.loading')}</p>
        ) : filter.total === 0 && viaTmdb.items.length === 0 ? (
          <p className="mt-6 text-14 font-medium text-tx3">{t('browse.none')}</p>
        ) : (
          <>
            {/* The same grid as every whole list (ListPage): seven posters across at 1440. */}
            <div className="mt-[calc(var(--u)*24)] grid grid-cols-[repeat(var(--posters),minmax(0,1fr))] gap-x-[var(--rail-gap)] gap-y-[calc(var(--u)*40)]">
              {visible.map((item) => {
                const key = entryKey(item)
                return (
                  <PosterCard
                    key={key}
                    title={item.name}
                    image={artworkFor(key, item.cover)}
                    kind={item.kind}
                    pending={!tmdbPosters.resolved.has(key)}
                    rating={item.rating}
                    meta={metaFor(item)}
                    figure={isByBudget ? costFor(item) : undefined}
                    audio={item.audio}
                    layout="grid"
                    onOpen={() => onPlayVod(item)}
                  />
                )
              })}
            </div>

            <div ref={sentinelRef} className="h-px" aria-hidden="true" />
            <p className="mt-8 text-center text-14 font-medium text-tx3">
              {hasMore ? t('browse.loadingMore', { n: filter.total - filter.visible.length }) : t('browse.end')}
            </p>
          </>
        )}
      </div>
    </main>
  )
}
