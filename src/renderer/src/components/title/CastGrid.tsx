import { useT } from '@/i18n'
import { SeeAllLink } from '../SeeAllLink'
import { CastLine } from './CastLine'
import { TitleCard } from './TitleCard'
import { castLayout } from '@/lib/castLayout'
import type { CastMember } from '@shared/types'

interface CastGridProps {
  /** The whole cast; the card shows the first of them. */
  cast: readonly CastMember[]
  /** Columns of twelve the card has: more of them, more people beside each other. */
  span: number
  onPerson: (person: { id: number; name: string }) => void
  onSeeAll: () => void
}

/** From this many lines on, the first stands under the heading and the last at the card's foot; fewer float between them. */
const LINES_TO_EDGES = 4

/** "Oyuncular": round photos with the name and the role beside them, spread over the card's height. */
export function CastGrid({ cast, span, onPerson, onSeeAll }: CastGridProps): React.JSX.Element {
  const t = useT()
  const { columns, people } = castLayout(span, cast.length)
  const title = t('detail.castTitle')
  const spread = Math.ceil(people / columns) < LINES_TO_EDGES ? 'content-evenly' : 'content-between'
  return (
    <TitleCard title={title} action={cast.length > people ? <SeeAllLink title={title} onClick={onSeeAll} /> : undefined}>
      <ul
        className={`mt-[calc(var(--u)*24)] grid flex-1 gap-x-[calc(var(--u)*21.33)] gap-y-[calc(var(--u)*16)] ${spread}`}
        style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
      >
        {cast.slice(0, people).map((person) => (
          <li key={person.id} className="min-w-0">
            <CastLine person={person} onOpen={() => onPerson({ id: person.id, name: person.name })} />
          </li>
        ))}
      </ul>
    </TitleCard>
  )
}
