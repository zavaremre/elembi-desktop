import { useT } from '@/i18n'
import { Art } from '../Art'
import { TitleArt } from '../TitleArt'
import { DottedFacts } from './DottedFacts'
import { runtimeText } from '@/lib/titleFacts'
import { backdrop, poster } from '@/lib/img'
import type { SeriesFilm } from '@/lib/collectionRow'
import type { TmdbItem } from '@shared/types'

interface SeriesFilmCardProps {
  film: SeriesFilm
  /** Beside the backdrop the card is wider than high: a poster would be cut to the middle of its title there. */
  isWide: boolean
  onOpen: (item: TmdbItem) => void
}

const HEADINGS = {
  first: 'title.seriesFilm.first',
  earlier: 'title.seriesFilm.earlier',
  next: 'title.seriesFilm.next',
  previous: 'title.seriesFilm.previous'
} as const satisfies Record<SeriesFilm['role'], string>

/** "Önce ilk filmi izle", "Serinin devamı": another film of the page's film series, which the provider has. */
export function SeriesFilmCard({ film: { item, role }, isWide, onOpen }: SeriesFilmCardProps): React.JSX.Element {
  const t = useT()
  const still = isWide ? backdrop(item.backdrop, 'w780') : null
  /* A poster names the film itself; a still does not. */
  const facts = [still ? item.title : null, item.year, runtimeText(item.runtime, t), t('title.seriesFilm.inList')].filter((fact): fact is string => Boolean(fact))
  return (
    <button type="button" onClick={() => onOpen(item)} title={item.title} className="title-picture">
      <Art src={still ?? poster(item.poster, 'w500')} alt={item.title} shape="fill" anchor="upper" flat fallback={<TitleArt name={item.title} kind="movie" />} />
      <span aria-hidden="true" className={`title-picture-shade ${still ? '' : 'is-poster'}`} />
      <span className="absolute inset-x-[calc(var(--u)*26.67)] bottom-[calc(var(--u)*26.67)] text-left">
        <span className="block text-16 leading-[22px] font-bold">{t(HEADINGS[role])}</span>
        <DottedFacts facts={facts} className="mt-1 text-12 font-medium text-tx2" />
      </span>
    </button>
  )
}
