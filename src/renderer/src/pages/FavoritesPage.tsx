import { PosterCard } from '@/components/PosterCard'
import { useT, type Key } from '@/i18n'
import { favoriteKey, type Favorites } from '@/hooks/useFavorites'
import type { Favorite } from '@shared/types'

interface FavoritesPageProps {
  favorites: Favorites
  onOpen: (row: Favorite) => void
  /** Whether the saved subscription carries it: a title it does not have cannot be watched here. */
  isAvailable: (row: Favorite) => boolean
}

const KIND_LABEL: Record<Favorite['kind'], Key> = {
  'tmdb-movie': 'hero.kind.movie',
  'tmdb-tv': 'hero.kind.tv',
  vod: 'hero.kind.movie',
  series: 'hero.kind.tv'
}

/** Everything the viewer kept that the provider carries, newest first. */
export function FavoritesPage({ favorites, onOpen, isAvailable }: FavoritesPageProps): React.JSX.Element {
  const t = useT()
  const rows = favorites.rows.filter(isAvailable)
  return (
    <main className="shell px-[var(--pad)] pt-6 pb-24">
      <div className="flex items-baseline gap-4">
        <h1 className="page-title">{t('fav.title')}</h1>
        <span className="text-[14.5px] font-medium text-tx3 tabular-nums">{t('common.count.titles', { n: rows.length })}</span>
      </div>

      {rows.length === 0 ? (
        <p className="mt-6 max-w-[60ch] text-[15px] font-medium text-tx2">
          {t('fav.empty')}
        </p>
      ) : (
        <div className="mt-6 grid grid-cols-[repeat(auto-fill,minmax(var(--poster-w),1fr))] gap-x-[clamp(14px,1.05vw,20px)] gap-y-7">
          {rows.map((row) => (
            <PosterCard
              key={row.key}
              title={row.title}
              image={row.image}
              meta={t(KIND_LABEL[row.kind])}
              layout="grid"
              favorite={favorites.has(favoriteKey(row.kind, row.id))}
              onToggleFavorite={() => favorites.toggle(row)}
              onOpen={() => onOpen(row)}
            />
          ))}
        </div>
      )}
    </main>
  )
}
