import { useMemo, useState } from 'react'
import { ChannelCard } from '@/components/ChannelCard'
import { useT, type Key } from '@/i18n'
import { PosterCard } from '@/components/PosterCard'
import { NoticeCard } from '@/components/NoticeCard'
import { ProviderFilterSheet } from '@/components/ProviderFilterSheet'
import { TitleBento } from '@/components/TitleBento'
import { useAudioVariants } from '@/hooks/useAudioVariants'
import { useProviderPosters } from '@/hooks/useProviderPosters'
import { useInfiniteScroll } from '@/hooks/useInfiniteScroll'
import { useProviderFilter, type ProviderSort } from '@/hooks/useProviderFilter'
import { useTmdbAtProvider } from '@/hooks/useTmdbAtProvider'
import { buildProviderIndex } from '@/lib/providerIndex'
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
  bento?: { popular: TmdbItem[]; topRated: TmdbItem[]; progress: Progress[]; loading: boolean; onOpenTmdb: (item: TmdbItem) => void }
  onRetry: () => void
}

/** Quick category chips under the heading, as on the TV: the busiest few; the sheet has them all. */
const QUICK_CATEGORIES = 8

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
  const filter = useProviderFilter<Channel | VodItem>(dataset.items, isChannels ? 'number' : 'newest', categories ?? EMPTY_SCOPE)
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
  const audioVariants = useAudioVariants(visibleVod)
  const tmdbPosters = useProviderPosters(visibleVod)
  /* Nothing until the lookup answers, so the card never swaps artwork. */
  const artworkFor = (key: string, cover: string | null): string | null =>
    poster(tmdbPosters.paths.get(key)) ?? (tmdbPosters.resolved.has(key) ? cover : null)
  const sentinelRef = useInfiniteScroll({ onMore: filter.showMore, enabled: hasMore && !loading })

  const quick = filter.categories.slice(0, QUICK_CATEGORIES)
  /* The chosen category stays among the chips even when it is not one of the busiest. */
  const chips = filter.category && !quick.some((facet) => facet.value === filter.category)
    ? [...quick, { value: filter.category, count: 0 }]
    : quick
  const filtered = Boolean(filter.country || filter.category)

  return (
    <main className="shell pt-6 pb-24">
      <div className="flex items-baseline gap-4 px-[var(--pad)]">
        <h1 className="page-title">{title}</h1>
        {loading ? null : (
          <span className="text-[14.5px] font-medium text-tx3 tabular-nums">
            {t(dataset.kind === 'series' ? 'browse.countSeries' : dataset.kind === 'vod' ? 'browse.countMovies' : 'live.channelCount', {
              n: dataset.items.length.toLocaleString(t('locale'))
            })}
          </span>
        )}
      </div>

      {bento && !isChannels && !error ? (
        <div className="mt-6">
          <TitleBento
            items={dataset.items.filter(isVod)}
            popular={bento.popular}
            topRated={bento.topRated}
            progress={bento.progress}
            loading={loading || bento.loading}
            onOpenVod={onPlayVod}
            onOpenTmdb={bento.onOpenTmdb}
          />
        </div>
      ) : null}

      <div className={`flex flex-wrap items-center gap-3 px-[var(--pad)] ${bento ? 'mt-12' : 'mt-6'}`}>
        {bento && !isChannels ? (
          <h2 className="section-title mr-auto">{dataset.kind === 'series' ? t('browse.allSeries') : t('browse.allMovies')}</h2>
        ) : null}
        <label className={`relative flex h-11 items-center ${bento ? 'w-[min(340px,100%)]' : 'w-[min(420px,100%)] mr-auto'}`}>
          <span className="sr-only">{isChannels ? t('browse.searchChannel') : t('browse.searchTitle')}</span>
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="pointer-events-none absolute left-4 text-tx3" aria-hidden="true">
            <circle cx="11" cy="11" r="7" />
            <path d="M20 20l-4-4" />
          </svg>
          <input
            value={filter.query}
            onChange={(e) => filter.setQuery(e.target.value)}
            placeholder={isChannels ? t('browse.searchChannel') : t('browse.searchTitle')}
            className="h-full w-full rounded-full border border-white/14 bg-white/8 pr-10 pl-11 text-[15px] font-medium text-tx placeholder:text-tx3 focus:border-white/40 focus:outline-none"
          />
          {filter.query ? (
            <button type="button" onClick={() => filter.setQuery('')} aria-label={t('search.clear')} className="absolute right-3 grid h-7 w-7 place-items-center rounded-full text-tx2 hover:bg-white/10 hover:text-tx">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>
          ) : null}
        </label>
        <button type="button" onClick={() => setSheetOpen(true)} aria-haspopup="dialog" className="btn-glass relative h-11 pl-4">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
            <path d="M4 6h16M7 12h10M10 18h4" />
          </svg>
          {t('browse.filter')}
          {filtered ? <i className="absolute top-1.5 right-2 h-2 w-2 rounded-full bg-live" aria-hidden="true" /> : null}
        </button>
      </div>

      {chips.length > 1 ? (
        <div className="mt-4 flex flex-wrap gap-2 px-[var(--pad)]" role="group" aria-label={t('browse.category')}>
          <button type="button" className="chip" aria-pressed={!filter.category} onClick={() => filter.setCategory('')}>
            {t('browse.all')}
          </button>
          {chips.map((facet) => (
            <button
              key={facet.value}
              type="button"
              className="chip"
              aria-pressed={facet.value === filter.category}
              onClick={() => filter.setCategory(facet.value === filter.category ? '' : facet.value)}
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
        onCategory={filter.setCategory}
        onReset={filter.reset}
        onClose={() => setSheetOpen(false)}
      />

      <div className="px-[var(--pad)]">
        {error ? (
          <div className="mt-6 max-w-[560px]">
            <NoticeCard icon="offline" title={t('browse.errorTitle')} message={error} actions={[{ label: t('common.retry'), onClick: onRetry }]} />
          </div>
        ) : loading ? (
          <p className="mt-6 text-[14px] font-medium text-tx3">{t('search.loading')}</p>
        ) : filter.total === 0 && viaTmdb.items.length === 0 ? (
          <p className="mt-6 text-[14.5px] font-medium text-tx3">{t('browse.none')}</p>
        ) : (
          <>
            <div
              className={`mt-7 grid gap-x-[clamp(14px,1.05vw,20px)] gap-y-7 ${
                isChannels ? 'grid-cols-[repeat(auto-fill,minmax(250px,1fr))]' : 'grid-cols-[repeat(auto-fill,minmax(var(--poster-w),1fr))]'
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
                      rating={item.rating}
                      meta={item.group}
                      audio={item.audio ?? audioVariants.get(item.id) ?? null}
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
