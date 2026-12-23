import { useT } from '@/i18n'
import { PictureCard } from './PictureCard'
import type { SeriesFilm } from '@/lib/collectionRow'
import type { TmdbItem } from '@shared/types'

interface SeriesFilmCardProps {
  film: SeriesFilm
  onOpen: (item: TmdbItem) => void
}

const HEADINGS = {
  first: 'title.seriesFilm.first',
  earlier: 'title.seriesFilm.earlier',
  next: 'title.seriesFilm.next',
  previous: 'title.seriesFilm.previous'
} as const satisfies Record<SeriesFilm['role'], string>

/** "Önce ilk filmi izle", "Serinin devamı": another film of the page's film series, which the provider has. */
export function SeriesFilmCard({ film: { item, role }, onOpen }: SeriesFilmCardProps): React.JSX.Element {
  const t = useT()
  return <PictureCard item={item} heading={t(HEADINGS[role])} isWide onOpen={onOpen} />
}
