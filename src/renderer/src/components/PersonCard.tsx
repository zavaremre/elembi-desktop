import { Art } from './Art'
import { useT } from '@/i18n'
import { poster } from '@/lib/img'

/** 'cast' in a title's cast list, 'poster' as wide as the posters around it, 'grid' as wide as its cell. */
type PersonCardSize = 'cast' | 'poster' | 'grid'

interface PersonCardProps {
  id: number
  name: string
  profile: string | null
  /** A photo address already made whole (a search hit's), used instead of [profile]. */
  photo?: string | null
  /** The role in a cast list, or what they are in on the trending row. */
  note?: string | null
  size?: PersonCardSize
  onOpen: () => void
}

const WIDTH: Record<PersonCardSize, string> = {
  cast: 'w-[max(96px,calc(var(--u)*128))]',
  poster: 'w-[var(--poster-w)]',
  grid: 'w-full'
}

/** Someone's 2:3 portrait, the name, and what they are known for or play. */
export function PersonCard({ id, name, profile, photo, note, size = 'cast', onOpen }: PersonCardProps): React.JSX.Element {
  const t = useT()
  const isCast = size === 'cast'
  return (
    <button type="button" onClick={onOpen} aria-label={t('card.personWorks', { name })} data-person={id} className={`block text-left ${WIDTH[size]}`}>
      <Art
        src={photo ?? poster(profile, isCast ? 'w185' : 'w342')}
        alt={name}
        shape="box"
        flat
        className={`lift aspect-[2/3] w-full ${isCast ? 'rounded-[calc(var(--u)*16)]' : 'rounded-[var(--radius-poster)]'}`}
      />
      <div className={`card-name ${isCast ? 'mt-[calc(var(--u)*10)]' : 'mt-[calc(var(--u)*16)]'}`}>{name}</div>
      {note ? <div className="card-meta mt-[calc(var(--u)*2.67)]">{note}</div> : null}
    </button>
  )
}
