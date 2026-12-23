import { useT } from '@/i18n'
import { Art } from '../Art'
import { TitleArt } from '../TitleArt'
import { DottedFacts } from './DottedFacts'
import { runtimeText } from '@/lib/titleFacts'
import { backdrop, poster } from '@/lib/img'
import type { TmdbItem } from '@shared/types'

interface PictureCardProps {
  /** A title the provider has. */
  item: TmdbItem
  /** What it is to the page's own title: "Serinin devamı". Left out under a heading that says it already. */
  heading?: string
  /** Wider than high: a poster would be cut to the middle of its title there. */
  isWide?: boolean
  onOpen: (item: TmdbItem) => void
}

/** Another title as a card that is its picture from edge to edge. */
export function PictureCard({ item, heading, isWide = false, onOpen }: PictureCardProps): React.JSX.Element {
  const t = useT()
  const still = isWide ? backdrop(item.backdrop, 'w780') : null
  /* A poster names the title itself; a still does not. */
  const facts = [still && heading ? item.title : null, item.year, runtimeText(item.runtime, t), t('title.seriesFilm.inList')].filter((fact): fact is string => Boolean(fact))
  return (
    <button type="button" onClick={() => onOpen(item)} title={item.title} className="title-picture">
      <Art src={still ?? poster(item.poster, 'w500')} alt={item.title} shape="fill" anchor="upper" flat fallback={<TitleArt name={item.title} kind={item.kind} />} />
      <span aria-hidden="true" className={`title-picture-shade ${still ? '' : 'is-poster'}`} />
      <span className="absolute inset-x-[calc(var(--u)*26.67)] bottom-[calc(var(--u)*26.67)] text-left">
        <span className="block text-16 leading-[22px] font-bold">{heading ?? item.title}</span>
        <DottedFacts facts={facts} className="mt-1 text-12 font-medium text-tx2" />
      </span>
    </button>
  )
}
