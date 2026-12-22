import { useT } from '@/i18n'
import { Art } from '@/components/Art'
import { ClearHistoryButton } from '@/components/ClearHistoryButton'
import { PersonCard } from '@/components/PersonCard'
import { PlatformCard } from '@/components/PlatformCard'
import { PosterCard } from '@/components/PosterCard'
import { ProviderPosterGrid } from '@/components/ProviderPosterGrid'
import { RecentCards, type RecentActions } from '@/components/RecentCards'
import { favoriteKey, type Favorites } from '@/hooks/useFavorites'
import { poster } from '@/lib/img'
import type { Platform } from '@/lib/platforms'
import type { RecentEntry } from '@/lib/recent'
import type { Genre, TmdbItem, TrendingPerson, VodItem } from '@shared/types'

type ListHeading = {
  /** A small line over the title, as a bento tile labels its list ("Çok konuşulanlar"). */
  caption?: string
  title: string
  meta?: string
  /** What an empty list says, where the page's own words would not do. */
  empty?: string
}

type ListContent =
  | { kind: 'tmdb'; items: TmdbItem[] }
  /** note: what stands under a card, its year and genre unless told otherwise. isMixed: films and series together. */
  | { kind: 'provider'; items: VodItem[]; note?: 'title' | 'added'; isMixed?: boolean }
  | { kind: 'platforms'; items: Platform[] }
  | { kind: 'people'; items: TrendingPerson[] }
  | { kind: 'history'; items: RecentEntry[] }

export type ListView = ListHeading & ListContent

interface ListPageProps {
  view: ListView
  loading?: boolean
  isPlayable: (item: TmdbItem) => boolean
  genres: readonly Genre[]
  favorites: Favorites
  onOpenTmdb: (item: TmdbItem) => void
  onOpenVod: (item: VodItem) => void
  onOpenPlatform: (name: string, categories: string[]) => void
  onOpenPerson: (person: { id: number; name: string }) => void
  /** The provider's films and series, for a watched title's own page and heart. */
  vod: VodItem[]
  series: VodItem[]
  recentActions: RecentActions
  onClearHistory: () => void
}

const SKELETON_COUNT = 14

/* As wide as the cards on Home, stretched to fill the line. */
const COLUMNS: Record<ListContent['kind'], string> = {
  tmdb: 'grid-cols-[repeat(auto-fill,minmax(var(--poster-w),1fr))]',
  provider: 'grid-cols-[repeat(auto-fill,minmax(var(--poster-w),1fr))]',
  people: 'grid-cols-[repeat(auto-fill,minmax(var(--poster-w),1fr))]',
  platforms: 'grid-cols-[repeat(auto-fill,minmax(var(--platform-w),1fr))]',
  history: 'grid-cols-[repeat(auto-fill,minmax(var(--recent-w),1fr))]'
}

/**
 * One grid page for every whole list: the showcase collections, the Films and Series bento's lists, and what
 * "See all" opens on Home (lib/homeLists.ts), the watch history among them, which can be cleared from here.
 */
export function ListPage({
  view,
  loading,
  isPlayable,
  genres,
  favorites,
  onOpenTmdb,
  onOpenVod,
  onOpenPlatform,
  onOpenPerson,
  vod,
  series,
  recentActions,
  onClearHistory
}: ListPageProps): React.JSX.Element {
  const t = useT()
  const tmdbItems = view.kind === 'tmdb' ? view.items.filter(isPlayable) : []
  const count = view.kind === 'tmdb' ? tmdbItems.length : view.items.length
  const gridClass = `grid gap-x-[var(--rail-gap)] gap-y-[calc(var(--u)*40)] ${COLUMNS[view.kind]}`

  const cards = (): React.ReactNode => {
    if (view.kind === 'tmdb') {
      return tmdbItems.map((item) => {
        const image = poster(item.poster)
        const kind = item.kind === 'tv' ? 'tmdb-tv' : 'tmdb-movie'
        return (
          <PosterCard
            key={item.id}
            title={item.title}
            image={image}
            kind={item.kind}
            rating={item.rating}
            meta={item.year}
            layout="grid"
            favorite={favorites.has(favoriteKey(kind, item.id))}
            onToggleFavorite={() => favorites.toggle({ kind, id: item.id, title: item.title, image })}
            onOpen={() => onOpenTmdb(item)}
          />
        )
      })
    }
    if (view.kind === 'provider') {
      return (
        <ProviderPosterGrid
          items={view.items}
          note={view.note ?? 'title'}
          genres={genres}
          isMixed={view.isMixed ?? false}
          favorites={favorites}
          onOpen={onOpenVod}
        />
      )
    }
    if (view.kind === 'platforms') {
      return view.items.map((platform) => (
        <PlatformCard
          key={platform.key}
          name={platform.name}
          count={platform.count}
          logo={platform.logo}
          categories={platform.categories}
          layout="grid"
          onClick={() => onOpenPlatform(platform.name, platform.categories)}
        />
      ))
    }
    if (view.kind === 'people') {
      return view.items.map((person) => (
        <PersonCard
          key={person.id}
          id={person.id}
          name={person.name}
          profile={person.profile}
          note={person.titles[0]?.title}
          size="grid"
          onOpen={() => onOpenPerson({ id: person.id, name: person.name })}
        />
      ))
    }
    return <RecentCards entries={view.items} layout="grid" vod={vod} series={series} favorites={favorites} actions={recentActions} />
  }

  return (
    <main className="shell px-[var(--pad)] pt-[calc(var(--u)*16)] pb-[calc(var(--u)*96)]">
      <div className="flex flex-wrap items-end justify-between gap-x-[calc(var(--u)*24)] gap-y-3 pb-[calc(var(--u)*32)]">
        <div className="flex min-w-0 flex-col gap-[calc(var(--u)*6)]">
          {view.caption ? <p className="text-[max(12px,calc(var(--u)*16))] font-semibold text-white/70">{view.caption}</p> : null}
          <div className="flex flex-wrap items-end gap-x-[calc(var(--u)*16)] gap-y-1">
            <h1 className="page-title">{view.title}</h1>
            {view.meta ? <span className="mb-[calc(var(--u)*6)] text-[max(13px,calc(var(--u)*18))] font-medium text-white/55 tabular-nums">{view.meta}</span> : null}
          </div>
        </div>
        {view.kind === 'history' && count > 0 ? <ClearHistoryButton className="btn-glass is-plain" onClear={onClearHistory} /> : null}
      </div>

      {loading && count === 0 ? (
        <div className={gridClass} aria-busy="true" aria-label={t('search.loading')}>
          {Array.from({ length: SKELETON_COUNT }, (_, i) => (
            <Art key={`skeleton-${i}`} src={null} alt="" shape={view.kind === 'history' ? 'still' : 'poster'} className="opacity-60" />
          ))}
        </div>
      ) : count === 0 ? (
        <p className="max-w-[calc(var(--u)*900)] text-[max(14px,calc(var(--u)*20))] font-medium text-white/70">
          {view.empty ?? t(view.kind === 'tmdb' ? 'list.emptyProvider' : 'list.empty')}
        </p>
      ) : (
        <div className={gridClass}>{cards()}</div>
      )}
    </main>
  )
}
