import { useT } from '@/i18n'
import { Art } from '../Art'
import { PlayGlyph } from './PlayGlyph'

interface TrailerCardProps {
  title: string
  image: string | null
  onOpen: () => void
}

/** The trailer as a picture to press. */
export function TrailerCard({ title, image, onOpen }: TrailerCardProps): React.JSX.Element {
  const t = useT()
  return (
    <button type="button" onClick={onOpen} aria-haspopup="dialog" aria-label={t('title.trailerOf', { name: title })} className="title-picture group/trailer">
      <Art src={image} alt="" shape="fill" anchor="upper" flat />
      <span aria-hidden="true" className="title-picture-shade" />
      <span className="absolute right-[calc(var(--u)*24)] bottom-[calc(var(--u)*24)] left-[calc(var(--u)*26.67)] flex items-center gap-[calc(var(--u)*18.67)] text-left">
        <span className="title-disc">
          <PlayGlyph />
        </span>
        <span className="truncate text-16 font-semibold">{t('detail.trailer')}</span>
      </span>
    </button>
  )
}
