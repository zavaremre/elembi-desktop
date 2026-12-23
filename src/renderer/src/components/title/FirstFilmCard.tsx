import { useT } from '@/i18n'
import { Art } from '../Art'
import { TitleArt } from '../TitleArt'
import { DottedFacts } from './DottedFacts'
import { runtimeText } from '@/lib/titleFacts'
import { backdrop, poster } from '@/lib/img'
import type { EarlierFilm } from '@/lib/collectionRow'
import type { TmdbItem } from '@shared/types'

interface FirstFilmCardProps {
  earlier: EarlierFilm
  /** Beside the backdrop the card is wider than high: a poster would be cut to the middle of its title there. */
  isWide: boolean
  onOpen: (item: TmdbItem) => void
}

/** "Önce ilk filmi izle": an earlier film of the series the provider has and the viewer has not seen. */
export function FirstFilmCard({ earlier: { item, isFirst }, isWide, onOpen }: FirstFilmCardProps): React.JSX.Element {
  const t = useT()
  const still = isWide ? backdrop(item.backdrop, 'w780') : null
  /* A poster names the film itself; a still does not. */
  const facts = [still ? item.title : null, item.year, runtimeText(item.runtime, t), t('title.first.inList')].filter((fact): fact is string => Boolean(fact))
  return (
    <button type="button" onClick={() => onOpen(item)} title={item.title} className="title-picture">
      <Art src={still ?? poster(item.poster, 'w500')} alt={item.title} shape="fill" anchor="upper" flat fallback={<TitleArt name={item.title} kind="movie" />} />
      <span aria-hidden="true" className={`title-picture-shade ${still ? '' : 'is-poster'}`} />
      <span className="absolute inset-x-[calc(var(--u)*26.67)] bottom-[calc(var(--u)*26.67)] text-left">
        <span className="block text-16 leading-[22px] font-bold">{t(isFirst ? 'title.first.film' : 'title.first.earlier')}</span>
        <span className="mt-1 flex flex-wrap items-center gap-x-2 text-12 font-medium text-tx2">
          <DottedFacts facts={facts} />
        </span>
      </span>
    </button>
  )
}
