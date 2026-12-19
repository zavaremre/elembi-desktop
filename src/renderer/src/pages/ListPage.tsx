import { useT } from '@/i18n'
import { PosterCard } from '@/components/PosterCard'
import { useProviderPosters } from '@/hooks/useProviderPosters'
import { poster } from '@/lib/img'
import type { TmdbItem, VodItem } from '@shared/types'

export type ListView =
  | { kind: 'tmdb'; title: string; meta?: string; items: TmdbItem[] }
  | { kind: 'provider'; title: string; meta?: string; items: VodItem[] }

interface ListPageProps {
  view: ListView
  loading?: boolean
  isPlayable: (item: TmdbItem) => boolean
  onOpenTmdb: (item: TmdbItem) => void
  onPlayVod: (item: VodItem) => void
}

/** One grid page shared by the showcase collections. */
export function ListPage({
  view,
  loading,
  isPlayable,
  onOpenTmdb,
  onPlayVod
}: ListPageProps): React.JSX.Element {
  const t = useT()
  /* Kept inside the branch so the discriminated union stays narrowed below. */
  const providerItems = view.kind === 'provider' ? view.items : []
  const tmdbPosters = useProviderPosters(providerItems)
  const artworkFor = (key: string, cover: string | null): string | null =>
    poster(tmdbPosters.paths.get(key)) ?? (tmdbPosters.resolved.has(key) ? cover : null)
  const tmdbItems = view.kind === 'tmdb' ? view.items.filter(isPlayable) : []
  const count = view.kind === 'tmdb' ? tmdbItems.length : view.items.length
  const gridClass = 'grid grid-cols-[repeat(auto-fill,minmax(var(--poster-w),1fr))] gap-x-[clamp(14px,1.05vw,20px)] gap-y-7'

  return (
    <main className="shell px-[var(--pad)] pt-6 pb-24">
      <div className="flex items-baseline gap-4 pb-6">
        <h1 className="page-title">{view.title}</h1>
        {view.meta ? <span className="text-[14.5px] font-medium text-tx3 tabular-nums">{view.meta}</span> : null}
      </div>

      {loading ? (
        <p className="text-[14px] font-medium text-tx3">{t('search.loading')}</p>
      ) : count === 0 ? (
        <p className="text-[15px] font-medium text-tx3">
          {view.kind === 'tmdb'
            ? t('list.emptyProvider')
            : t('list.empty')}
        </p>
      ) : (
        <div className={gridClass}>
          {view.kind === 'tmdb'
            ? tmdbItems.map((item) => (
                <PosterCard
                  key={item.id}
                  title={item.title}
                  image={poster(item.poster)}
                  kind={item.kind}
                  rating={item.rating}
                  meta={item.year}
                  layout="grid"
                  onOpen={() => onOpenTmdb(item)}
                />
              ))
            : null}

          {view.kind === 'provider'
            ? view.items.map((item) => (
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
              ))
            : null}
        </div>
      )}
    </main>
  )
}
