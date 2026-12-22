import { useT } from '@/i18n'
import { PersonCard } from './PersonCard'
import type { AsyncState } from '@/hooks/useAsync'
import type { PersonHit, TrendingPerson } from '@shared/types'

interface PeopleResultsProps {
  searching: boolean
  hits: PersonHit[]
  trending: AsyncState<TrendingPerson[]>
  onOpenPerson: (person: { id: number; name: string }) => void
}

/** The "Oyuncu" view: the people a typed name finds, or the week's faces before one is typed. */
export function PeopleResults({ searching, hits, trending, onOpenPerson }: PeopleResultsProps): React.JSX.Element {
  const t = useT()
  if (searching) {
    return hits.length === 0 ? (
      <p className="mt-6 text-[14.5px] font-medium text-tx3">{t('search.peopleNone')}</p>
    ) : (
      <ul className="mt-6 flex flex-wrap gap-x-[var(--rail-gap)] gap-y-[calc(var(--u)*40)]" aria-label={t('filter.kind.person')}>
        {hits.map((person) => (
          <li key={person.id}>
            <PersonCard id={person.id} name={person.name} profile={null} photo={person.profile} note={person.known} onOpen={() => onOpenPerson({ id: person.id, name: person.name })} />
          </li>
        ))}
      </ul>
    )
  }
  const people = trending.data ?? []
  return (
    <>
      <p className="mt-6 text-[14.5px] font-medium text-tx3">{t('search.peopleHint')}</p>
      {people.length > 0 ? (
        <ul className="mt-5 flex flex-wrap gap-x-[var(--rail-gap)] gap-y-[calc(var(--u)*40)]" aria-label={t('search.peopleTrending')}>
          {people.map((person) => (
            <li key={person.id}>
              <PersonCard
                id={person.id}
                name={person.name}
                profile={person.profile}
                note={person.titles[0]?.title ?? null}
                onOpen={() => onOpenPerson({ id: person.id, name: person.name })}
              />
            </li>
          ))}
        </ul>
      ) : null}
    </>
  )
}
