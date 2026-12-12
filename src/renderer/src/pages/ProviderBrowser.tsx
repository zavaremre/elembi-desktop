import { useMemo } from 'react'
import { ChannelCard } from '@/components/ChannelCard'
import { useT, type Key } from '@/i18n'
import { PosterCard } from '@/components/PosterCard'
import { ProviderFilterSidebar } from '@/components/ProviderFilterSidebar'
import { SortSelect } from '@/components/SortSelect'
import { useAudioVariants } from '@/hooks/useAudioVariants'
import { useProviderPosters } from '@/hooks/useProviderPosters'
import { useInfiniteScroll } from '@/hooks/useInfiniteScroll'
import { useProviderFilter, type ProviderSort } from '@/hooks/useProviderFilter'
import { useTmdbAtProvider } from '@/hooks/useTmdbAtProvider'
import { buildProviderIndex } from '@/lib/providerIndex'
import { entryKey } from '@/lib/tmdbAtProvider'
import { poster } from '@/lib/img'
import type { Channel, NowNext, VodItem } from '@shared/types'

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
  categories
}: ProviderBrowserProps): React.JSX.Element {
  const t = useT()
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

  return (
    <main className="shell flex gap-8 px-[var(--pad)]">
      <ProviderFilterSidebar
        countries={filter.countries}
        categories={filter.categories}
        country={filter.country}
        category={filter.category}
        onCountry={filter.setCountry}
        onCategory={filter.setCategory}
        onReset={filter.reset}
      />

      <div className="min-w-0 flex-1 pt-6 pb-24">
        <div className="flex items-center gap-3.5">
          <h1 className="text-[clamp(26px,3.4vw,38px)] font-extrabold">{title}</h1>
          {loading ? null : (
            <span className="text-[14px] text-tx2">{t('filter.resultCount', { n: filter.total.toLocaleString(t('locale')) })}</span>
          )}
          <span className="ml-auto">
            <SortSelect value={filter.sort} options={isChannels ? CHANNEL_SORTS : VOD_SORTS} onChange={filter.setSort} />
          </span>
        </div>

        <label className="mt-4 block">
          <span className="sr-only">{isChannels ? t('browse.searchChannel') : t('browse.searchTitle')}</span>
          <div className="flex h-12 items-center gap-3 rounded-[14px] border border-line bg-surf px-4 focus-within:border-tx/50">
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              className="shrink-0 text-tx2"
              aria-hidden="true"
            >
              <circle cx="11" cy="11" r="7" />
              <path d="M16.5 16.5 21 21" />
            </svg>
            <input
              value={filter.query}
              onChange={(e) => filter.setQuery(e.target.value)}
              placeholder={isChannels ? t('browse.searchChannel') : t('browse.searchTitle')}
              className="h-full flex-1 bg-transparent text-[15px] outline-none placeholder:text-tx2"
            />
            {filter.query ? (
              <button type="button" onClick={() => filter.setQuery('')} aria-label={t('search.clear')} className="text-tx2 hover:text-tx">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                  <path d="M6 6l12 12M18 6L6 18" />
                </svg>
              </button>
            ) : null}
          </div>
        </label>

        {error ? (
          <p className="mt-6 text-[13px] text-live">{error}</p>
        ) : loading ? (
          <p className="mono mt-6 text-[12px] tracking-[0.12em] text-acc uppercase">{t('search.loading')}</p>
        ) : filter.total === 0 && viaTmdb.items.length === 0 ? (
          <p className="mt-6 text-[14px] text-tx3">{t('browse.none')}</p>
        ) : (
          <>
            <div
              className={`mt-6 grid gap-4 lg:gap-5 ${
                isChannels ? 'grid-cols-[repeat(auto-fill,minmax(240px,1fr))]' : 'grid-cols-[repeat(auto-fill,minmax(136px,1fr))]'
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
            <p className="mono mt-6 text-center text-[11px] text-tx3">
              {hasMore ? t('browse.loadingMore', { n: filter.total - filter.visible.length }) : t('browse.end')}
            </p>
          </>
        )}
      </div>
    </main>
  )
}
