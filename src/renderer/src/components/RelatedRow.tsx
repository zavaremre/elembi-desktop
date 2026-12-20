import { useT } from '@/i18n'
import { PosterCard } from './PosterCard'
import { Row } from './Row'
import { titleKey } from '@/lib/genreRails'
import { poster } from '@/lib/img'
import { splitTitleYear } from '@shared/title'
import type { RelatedRowView } from '@/hooks/useRelatedRows'
import type { TitleFacts, TmdbItem, VodItem } from '@shared/types'

interface RelatedRowProps {
  row: RelatedRowView
  /** TMDB posters of the provider's best rated titles (useGenreRails), so a provider card asks nobody for one. */
  facts: ReadonlyMap<string, TitleFacts>
  onOpenTmdb: (item: TmdbItem) => void
  onOpenVod: (item: VodItem) => void
}

/**
 * One related row of a title page (useRelatedRows): TMDB titles open their TMDB page, provider entries the
 * provider's page; the film series' next film carries "Sıradaki" in the card's badge style.
 */
export function RelatedRow({ row, facts, onOpenTmdb, onOpenVod }: RelatedRowProps): React.JSX.Element {
  const t = useT()
  return (
    <Row title={row.title} meta={row.meta}>
      {row.cards.map((card) => {
        if (card.source === 'tmdb') {
          const { item } = card
          return (
            <PosterCard
              key={`tmdb-${item.kind}-${item.id}`}
              title={item.title}
              image={poster(item.poster)}
              kind={item.kind}
              rating={item.rating}
              meta={item.year}
              flag={card.next ? { text: t('detail.upNext'), tone: 'new' } : undefined}
              onOpen={() => onOpenTmdb(item)}
            />
          )
        }
        const { item } = card
        const year = splitTitleYear(item.name).year
        return (
          <PosterCard
            key={`vod-${item.kind}-${item.id}`}
            title={item.name}
            image={poster(facts.get(titleKey(item))?.poster) ?? item.cover}
            kind={item.kind}
            rating={item.rating}
            meta={year ? String(year) : null}
            audio={item.audio}
            onOpen={() => onOpenVod(item)}
          />
        )
      })}
    </Row>
  )
}
