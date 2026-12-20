import { useMemo, useRef, useState } from 'react'
import { ChannelCard } from '@/components/ChannelCard'
import { useT, type Key } from '@/i18n'
import { PosterCard } from '@/components/PosterCard'
import { NoticeCard } from '@/components/NoticeCard'
import { ProviderFilterSheet } from '@/components/ProviderFilterSheet'
import { TitleBento } from '@/components/TitleBento'
import { useProviderPosters } from '@/hooks/useProviderPosters'
import { useAdultGate } from '@/hooks/useAdultGate'
import { useInfiniteScroll } from '@/hooks/useInfiniteScroll'
import { useProviderFilter, type ProviderSort } from '@/hooks/useProviderFilter'
import { useTmdbAtProvider } from '@/hooks/useTmdbAtProvider'
import { buildProviderIndex } from '@/lib/providerIndex'
import type { BentoList } from '@/lib/bentoLists'
import { entryKey } from '@/lib/tmdbAtProvider'
import { poster } from '@/lib/img'
import type { Channel, NowNext, Progress, TmdbItem, VodItem } from '@shared/types'

type Dataset = { kind: 'channels'; items: Channel[] } | { kind: 'vod'; items: VodItem[] } | { kind: 'series'; items: VodItem[] }

interface ProviderBrowserProps {
  title: string
  dataset: Dataset
  loading: boolean
  error: string | null
  guide: Map<number, NowNext>
  onPlayChannel: (channel: Channel) => void
  onPlayVod: (item: VodItem) => void
  /** Opens scoped to a platform's categories, as the platform cards do. */
  categories?: string[]
  /** The bento's sources; without them (a platform's page) the page has no bento. */
  bento?: {
    talked: TmdbItem[]
    topRated: TmdbItem[]
    progress: Progress[]
    loading: boolean
    onPlay: (item: VodItem) => void
    onOpenTmdb: (item: TmdbItem) => void
    /** Opens the list a many-title tile previews, on its own page. */
    onOpenList: (list: BentoList) => void
  }
  onRetry: () => void
}

const CHANNEL_SORTS: { value: ProviderSort; key: Key }[] = [
  { value: 'number', key: 'browse.byNumber' },
  { value: 'name', key: 'browse.byName' }
]

const VOD_SORTS: { value: ProviderSort; key: Key }[] = [
  { value: 'newest', key: 'browse.newest' },
  { value: 'rating', key: 'filter.sort.score' },
  { value: 'name', key: 'browse.byName' }
]

/** Only VodItem carries a `kind`, which makes it the discriminant. */
/* A stable empty array, so the scope memo does not see a new one each render. */
const EMPTY_SCOPE: string[] = []

const isVod = (entry: Channel | VodItem): entry is VodItem => 'kind' in entry
const isChannel = (entry: Channel | VodItem): entry is Channel => !('kind' in entry)

/** Browse the provider catalogue by country and category: live TV, movies, series. */
export function ProviderBrowser({
  title,
  dataset,
  loading,
  error,
  guide,
  onPlayChannel,
  onPlayVod,
  categories,
  bento,
  onRetry
}: ProviderBrowserProps): React.JSX.Element {
  const t = useT()
  const [sheetOpen, setSheetOpen] = useState(false)
  const isChannels = dataset.kind === 'channels'
  const adult = useAdultGate()
  const filter = useProviderFilter<Channel | VodItem>(dataset.items, isChannels ? 'number' : 'newest', categories ?? EMPTY_SCOPE, !adult.confirmed)
  /* An adult category is opened only after the over-18 question; "Hayır" leaves the chips as they were. */
  const chooseCategory = (value: string): void => {
    if (value && filter.adultCategories.has(value)) adult.request(() => filter.setCategory(value))
    else filter.setCategory(value)
  }
  /*
   * A typed title is also looked up on TMDB, by every name it knows the title
   * by, within what the page and its filters allow: "room" finds the panel's
   * "Oda". Indexed only while searching, as the pool runs to thousands.
   */
  const searching = !isChannels && filter.query.trim().length > 0
  const titleIndex = useMemo(() => (searching ? buildProviderIndex(filter.pool.filter(isVod)) : null), [searching, filter.pool])
  const listed = useMemo(() => new Set(filter.matched.filter(isVod).map(entryKey)), [filter.matched])
  const viaTmdb = useTmdbAtProvider(searching ? filter.query : '', titleIndex, listed)
  const hasMore = filter.visible.length < filter.total
  /* After every name match, so what the panel itself calls the title still comes first. */
  const visibleVod = [...filter.visible.filter(isVod), ...(hasMore ? [] : viaTmdb.items)]
  const tmdbPosters = useProviderPosters(visibleVod)
  /* Nothing until the lookup answers, so the card never swaps artwork. */
  const artworkFor = (key: string, cover: string | null): string | null =>
    poster(tmdbPosters.paths.get(key)) ?? (tmdbPosters.resolved.has(key) ? cover : null)
  const sentinelRef = useInfiniteScroll({ onMore: filter.showMore, enabled: hasMore && !loading })

  /* Every category as a pill in one sideways row, as on the TV. */
  const chips = filter.categories
  const filtered = Boolean(filter.country || filter.category)

  const [searchOpen, setSearchOpen] = useState(false)
  const gridTop = useRef<HTMLDivElement>(null)
  const toGrid = (): void => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    gridTop.current?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' })
  }
  const countKey = dataset.kind === 'series' ? 'browse.countSeries' : dataset.kind === 'vod' ? (categories ? 'common.count.items' : 'browse.countMovies') : 'live.channelCount'

  return (
    <main className="shell pt-[calc(var(--u)*16)] pb-[calc(var(--u)*96)]">
      {/* The TV's page top (TitleBrowserPage.kt): the title at 40 and the count beside it. */}
      <div className="flex items-end gap-[calc(var(--u)*16)] px-[var(--pad)]">
        <h1 className="page-title">{title}</h1>
        {loading ? null : (
          <span className="mb-[calc(var(--u)*6)] text-[max(13px,calc(var(--u)*18))] font-medium text-white/55 tabular-nums">
            {t(countKey, { n: filter.shown.length.toLocaleString(t('locale')) })}
          </span>
        )}
      </div>

      {bento && !isChannels && !error ? (
        <div className="mt-[calc(var(--u)*26)]">
          <TitleBento
            items={filter.shown.filter(isVod)}
            series={dataset.kind === 'series'}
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
        </div>
      ) : null}

      <div ref={gridTop} className={`flex scroll-mt-[calc(var(--u)*24)] items-center gap-[calc(var(--u)*12)] px-[var(--pad)] ${bento ? 'mt-[calc(var(--u)*48)]' : 'mt-[calc(var(--u)*28)]'}`}>
        <h2 className="section-title mr-auto">
          {t(dataset.kind === 'series' ? 'browse.allSeries' : dataset.kind === 'vod' && !categories ? 'browse.allMovies' : 'browse.allTitles')}
        </h2>
        {/* "Search titles" as on the TV; here it opens a field in its place, which searches this page. */}
        {searchOpen || filter.query ? (
          <label className="relative flex h-[max(38px,calc(var(--u)*60))] w-[min(calc(var(--u)*460),100%)] items-center">
            <span className="sr-only">{isChannels ? t('browse.searchChannel') : t('browse.searchTitle')}</span>
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="pointer-events-none absolute left-[calc(var(--u)*22)] text-white/70" aria-hidden="true">
              <circle cx="11" cy="11" r="6.5" />
              <path d="m16 16 4.5 4.5" />
            </svg>
            <input
              autoFocus
              value={filter.query}
              onChange={(e) => filter.setQuery(e.target.value)}
              onBlur={() => setSearchOpen(false)}
              placeholder={isChannels ? t('browse.searchChannel') : t('browse.searchTitle')}
              className="h-full w-full rounded-full border border-white/30 bg-white/12 pr-12 pl-[calc(var(--u)*22+26px)] text-[max(14px,calc(var(--u)*21))] font-medium text-tx placeholder:text-white/55 focus:border-white focus:outline-none"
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
          {filtered ? <i className="absolute top-2 right-3 h-2 w-2 rounded-full bg-live" aria-hidden="true" /> : null}
        </button>
      </div>

      {chips.length > 1 ? (
        <div className="scroller mt-[calc(var(--u)*4)] [--fade:0px]" role="group" aria-label={t('browse.category')}>
          <button type="button" className="chip" aria-pressed={!filter.category} onClick={() => filter.setCategory('')}>
            {t('browse.all')}
          </button>
          {chips.map((facet) => (
            <button
              key={facet.value}
              type="button"
              className="chip"
              aria-pressed={facet.value === filter.category}
              onClick={() => chooseCategory(facet.value === filter.category ? '' : facet.value)}
            >
              {facet.value}
            </button>
          ))}
        </div>
      ) : null}

      <ProviderFilterSheet
        open={sheetOpen}
        countries={filter.countries}
        categories={filter.categories}
        country={filter.country}
        category={filter.category}
        sorts={isChannels ? CHANNEL_SORTS : VOD_SORTS}
        sort={filter.sort}
        total={filter.total}
        onSort={filter.setSort}
        onCountry={filter.setCountry}
        onCategory={chooseCategory}
        onReset={filter.reset}
        onClose={() => setSheetOpen(false)}
      />

      <div className="px-[var(--pad)]">
        {error ? (
          <div className="mt-[8vh]">
            <NoticeCard layout="stacked" icon="offline" title={t('browse.errorTitle')} message={error} actions={[{ label: t('common.retry'), onClick: onRetry }]} />
          </div>
        ) : loading ? (
          <p className="mt-6 text-[14px] font-medium text-tx3">{t('search.loading')}</p>
        ) : filter.total === 0 && viaTmdb.items.length === 0 ? (
          <p className="mt-6 text-[14.5px] font-medium text-tx3">{t('browse.none')}</p>
        ) : (
          <>
            {/* The TV's grid: posters 210 wide, 35 apart, seven across its 1680 column. */}
            <div
              className={`mt-[calc(var(--u)*24)] grid gap-x-[calc(var(--u)*35)] gap-y-[calc(var(--u)*32)] ${
                isChannels ? 'grid-cols-[repeat(auto-fill,minmax(var(--wide-w),1fr))]' : 'grid-cols-[repeat(auto-fill,minmax(var(--poster-w),1fr))]'
              }`}
            >
              {dataset.kind === 'channels'
                ? filter.visible
                    .filter(isChannel)
                    .map((channel) => (
                      <ChannelCard
                        key={channel.id}
                        channel={channel}
                        guide={guide.get(channel.id) ?? null}
                        layout="grid"
                        onPlay={() => onPlayChannel(channel)}
                      />
                    ))
                : visibleVod.map((item) => (
                    <PosterCard
                      key={`${item.kind}-${item.id}`}
                      title={item.name}
                      image={artworkFor(`${item.kind}-${item.id}`, item.cover)}
                      kind={item.kind}
                      pending={!tmdbPosters.resolved.has(`${item.kind}-${item.id}`)}
                      rating={item.rating}
                      meta={item.group}
                      audio={item.audio}
                      layout="grid"
                      onOpen={() => onPlayVod(item)}
                    />
                  ))}
            </div>

            <div ref={sentinelRef} className="h-px" aria-hidden="true" />
            <p className="mt-8 text-center text-[13px] font-medium text-tx3">
              {hasMore ? t('browse.loadingMore', { n: filter.total - filter.visible.length }) : t('browse.end')}
            </p>
          </>
        )}
      </div>
    </main>
  )
}
