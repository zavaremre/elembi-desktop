import { useT } from '@/i18n'
import { PosterCard, type CardLayout } from './PosterCard'
import { titleKey } from '@/lib/genreRails'
import { poster } from '@/lib/img'
import type { Favorites } from '@/hooks/useFavorites'
import type { RelatedCard } from '@/lib/relatedRows'
import { splitTitleYear } from '@shared/title'
import type { TitleFacts, TmdbItem, VodItem } from '@shared/types'

interface RelatedCardViewProps {
  card: RelatedCard
  /** TMDB posters of the provider's best rated titles (useGenreRails), so a provider card asks nobody for one. */
  facts: ReadonlyMap<string, TitleFacts>
  favorites: Favorites
  layout?: CardLayout
  onOpenTmdb: (item: TmdbItem) => void
  onOpenVod: (item: VodItem) => void
}

/**
 * One title of a related row: a TMDB title opens its TMDB page, a provider entry the provider's page; the film
 * series' next film carries "Sıradaki" in the card's badge style.
 */
export function RelatedCardView({ card, facts, favorites, layout, onOpenTmdb, onOpenVod }: RelatedCardViewProps): React.JSX.Element {
  const t = useT()
  if (card.source === 'tmdb') {
    const { item } = card
    const heart = { kind: item.kind === 'tv' ? 'tmdb-tv' : 'tmdb-movie', id: item.id } as const
    return (
      <PosterCard
        title={item.title}
        image={poster(item.poster)}
        kind={item.kind}
        rating={item.rating}
        meta={item.year}
        badge={card.next ? t('detail.upNext') : null}
        layout={layout}
        favorite={favorites.has(heart)}
        onToggleFavorite={() => favorites.toggle({ ...heart, title: item.title, image: poster(item.poster, 'w500') })}
        onOpen={() => onOpenTmdb(item)}
      />
    )
  }
  const { item } = card
  const year = splitTitleYear(item.name).year
  const image = poster(facts.get(titleKey(item))?.poster) ?? item.cover
  return (
    <PosterCard
      title={item.name}
      image={image}
      kind={item.kind}
      rating={item.rating}
      meta={year ? String(year) : null}
      audio={item.audio}
      layout={layout}
      favorite={favorites.has(item)}
      onToggleFavorite={() => favorites.toggle({ kind: item.kind, id: item.id, title: item.name, image })}
      onOpen={() => onOpenVod(item)}
    />
  )
}
