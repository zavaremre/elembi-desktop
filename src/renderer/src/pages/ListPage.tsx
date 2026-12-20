import { useT } from '@/i18n'
import { PosterCard } from '@/components/PosterCard'
import { useProviderPosters } from '@/hooks/useProviderPosters'
import { poster } from '@/lib/img'
import type { TmdbItem, VodItem } from '@shared/types'

/** caption: a small line over the title, as a bento tile labels its list ("Çok konuşulanlar"). */
export type ListView =
  | { kind: 'tmdb'; caption?: string; title: string; meta?: string; items: TmdbItem[] }
  | { kind: 'provider'; caption?: string; title: string; meta?: string; items: VodItem[] }

interface ListPageProps {
  view: ListView
  loading?: boolean
  isPlayable: (item: TmdbItem) => boolean
  onOpenTmdb: (item: TmdbItem) => void
  onPlayVod: (item: VodItem) => void
}

/** One grid page shared by the showcase collections and the Films and Series bento's lists, laid out as their grid. */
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
  /* The Films and Series grid's measures (ProviderBrowser), so a list opened from their bento reads as part of them. */
  const gridClass = 'grid grid-cols-[repeat(auto-fill,minmax(var(--poster-w),1fr))] gap-x-[calc(var(--u)*35)] gap-y-[calc(var(--u)*32)]'

  return (
    <main className="shell px-[var(--pad)] pt-[calc(var(--u)*16)] pb-[calc(var(--u)*96)]">
      <div className="flex flex-col gap-[calc(var(--u)*6)] pb-[calc(var(--u)*24)]">
        {view.caption ? <p className="text-[max(12px,calc(var(--u)*16))] font-semibold text-white/70">{view.caption}</p> : null}
        <div className="flex flex-wrap items-end gap-x-[calc(var(--u)*16)] gap-y-1">
          <h1 className="page-title">{view.title}</h1>
          {view.meta ? <span className="mb-[calc(var(--u)*6)] text-[max(13px,calc(var(--u)*18))] font-medium text-white/55 tabular-nums">{view.meta}</span> : null}
        </div>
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
