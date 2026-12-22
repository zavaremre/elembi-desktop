import { useState } from 'react'
import { useT } from '@/i18n'
import { PosterCard } from './PosterCard'
import { favoriteKey, type Favorites } from '@/hooks/useFavorites'
import { useInfiniteScroll } from '@/hooks/useInfiniteScroll'
import { useProviderPosters } from '@/hooks/useProviderPosters'
import { useTitleMeta } from '@/hooks/useTitleMeta'
import { addedLabel } from '@/lib/fresh'
import { poster } from '@/lib/img'
import type { Genre, VodItem } from '@shared/types'

interface ProviderPosterGridProps {
  items: VodItem[]
  /** The grey words under a card: the title's year and genre, or when it came in. */
  note: 'title' | 'added'
  /** TMDB's genres in the interface's language, for the note's names. */
  genres: readonly Genre[]
  /** Films and series share the grid, so a series says that it is one. */
  isMixed: boolean
  favorites: Favorites
  onOpen: (item: VodItem) => void
}

/** Rows are drawn, and their artwork looked up, this many titles at a time as the page is scrolled. */
const PAGE_SIZE = 60

/** The cells of a grid of the provider's titles; the grid around them is the page's. */
export function ProviderPosterGrid({ items, note, genres, isMixed, favorites, onOpen }: ProviderPosterGridProps): React.JSX.Element {
  const t = useT()
  const metaOf = useTitleMeta(genres)
  const [shown, setShown] = useState(PAGE_SIZE)
  const visible = items.slice(0, shown)
  const hasMore = shown < items.length
  const sentinelRef = useInfiniteScroll({ onMore: () => setShown((count) => count + PAGE_SIZE), enabled: hasMore, drawn: shown })
  const { paths, resolved } = useProviderPosters(visible)

  const noteFor = (item: VodItem): string | null => {
    if (note === 'title') return metaOf(item)
    const label = addedLabel(item.added)
    return label ? t(label.key, { n: label.days }) : null
  }

  return (
    <>
      {visible.map((item) => {
        const key = `${item.kind}-${item.id}`
        /* Nothing until the lookup answers, so the picture is never swapped under the viewer. */
        const image = poster(paths.get(key)) ?? (resolved.has(key) ? item.cover : null)
        return (
          <PosterCard
            key={key}
            title={item.name}
            image={image}
            kind={item.kind}
            badge={isMixed && item.kind === 'series' ? t('row.badge.series') : null}
            pending={!resolved.has(key)}
            rating={item.rating}
            meta={noteFor(item)}
            audio={item.audio}
            layout="grid"
            favorite={favorites.has(favoriteKey(item.kind, item.id))}
            onToggleFavorite={() => favorites.toggle({ kind: item.kind, id: item.id, title: item.name, image })}
            onOpen={() => onOpen(item)}
          />
        )
      })}
      {hasMore ? <div ref={sentinelRef} className="col-span-full h-px" aria-hidden="true" /> : null}
    </>
  )
}
