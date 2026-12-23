import { useT } from '@/i18n'
import { SeeAllLink } from '../SeeAllLink'
import { CastFace } from './CastFace'
import type { CastMember } from '@shared/types'

interface CastCirclesProps {
  cast: readonly CastMember[]
  onPerson: (person: { id: number; name: string }) => void
  onSeeAll: () => void
}

const FACES = 7
/** In a narrow window seven names would run into each other. */
const FACES_WHEN_NARROW = 5
const ONLY_WHEN_NARROW = '@min-[740px]:hidden'
const ONLY_WHEN_WIDE = '@max-[740px]:hidden'

/** "Oyuncular" on a series' page: a row of faces. */
export function CastCircles({ cast, onPerson, onSeeAll }: CastCirclesProps): React.JSX.Element {
  const t = useT()
  const title = t('detail.castTitle')
  const isFullRow = cast.length >= FACES
  return (
    <section className="@container">
      <div className="flex min-h-8 items-center justify-between gap-6">
        <h2 className="text-18 leading-6 font-bold">{title}</h2>
        {cast.length > FACES_WHEN_NARROW ? (
          <span className={cast.length > FACES ? undefined : ONLY_WHEN_NARROW}>
            <SeeAllLink title={title} onClick={onSeeAll} />
          </span>
        ) : null}
      </div>
      {/* Fewer than a full row start at the left rather than spread over it. */}
      <ul className={`title-faces ${isFullRow ? 'justify-between' : 'gap-[calc(var(--u)*56)]'}`}>
        {cast.slice(0, FACES).map((person, place) => (
          <li key={person.id} className={place < FACES_WHEN_NARROW ? undefined : ONLY_WHEN_WIDE}>
            <CastFace person={person} onOpen={() => onPerson({ id: person.id, name: person.name })} />
          </li>
        ))}
      </ul>
    </section>
  )
}
