import { RelatedCardView } from './RelatedCardView'
import { Row } from './Row'
import type { Favorites } from '@/hooks/useFavorites'
import type { RelatedRowView } from '@/hooks/useRelatedRows'
import type { TitleFacts, TmdbItem, VodItem } from '@shared/types'

interface RelatedRowProps {
  row: RelatedRowView
  facts: ReadonlyMap<string, TitleFacts>
  favorites: Favorites
  onOpenTmdb: (item: TmdbItem) => void
  onOpenVod: (item: VodItem) => void
}

/** One related row of a title page (useRelatedRows) as a rail. */
export function RelatedRow({ row, facts, favorites, onOpenTmdb, onOpenVod }: RelatedRowProps): React.JSX.Element {
  return (
    <Row title={row.title}>
      {row.cards.map((card) => (
        <RelatedCardView
          key={`${card.source}-${card.item.kind}-${card.item.id}`}
          card={card}
          facts={facts}
          favorites={favorites}
          onOpenTmdb={onOpenTmdb}
          onOpenVod={onOpenVod}
        />
      ))}
    </Row>
  )
}
