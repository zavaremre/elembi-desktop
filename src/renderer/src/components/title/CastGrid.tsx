import { useT } from '@/i18n'
import { SeeAllLink } from '../SeeAllLink'
import { CastLine } from './CastLine'
import { TitleCard } from './TitleCard'
import { GRID_COLUMNS, castRowsBeside } from '@/lib/filmGrid'
import type { CastMember } from '@shared/types'

interface CastGridProps {
  /** The whole cast; the card shows the first of them. */
  cast: readonly CastMember[]
  /** Columns of twelve the card has: more of them, more people beside each other. */
  span: number
  /** The plot, when it stands beside the card: a short one takes a shorter card, not one with a hole in it. */
  plotBeside?: string | null
  onPerson: (person: { id: number; name: string }) => void
  onSeeAll: () => void
  className?: string
}

const layoutOf = (span: number, plotBeside: string | null): { columns: number; people: number } => {
  if (span <= 6) return { columns: 2, people: 10 }
  if (span === GRID_COLUMNS) return { columns: 5, people: 10 }
  return { columns: 3, people: 3 * (plotBeside === null ? 4 : castRowsBeside(plotBeside)) }
}

/** "Oyuncular": round photos with the name and the role beside them. */
export function CastGrid({ cast, span, plotBeside = null, onPerson, onSeeAll, className }: CastGridProps): React.JSX.Element {
  const t = useT()
  const { columns, people } = layoutOf(span, plotBeside)
  const title = t('detail.castTitle')
  return (
    <TitleCard title={title} className={className} action={cast.length > people ? <SeeAllLink title={title} onClick={onSeeAll} /> : undefined}>
      <ul
        className="mt-[calc(var(--u)*24)] grid gap-x-[calc(var(--u)*21.33)] gap-y-[calc(var(--u)*26.67)]"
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
