import { useT } from '@/i18n'
import { RoundPortrait } from './RoundPortrait'
import type { CastMember } from '@shared/types'

interface CastLineProps {
  person: CastMember
  onOpen: () => void
}

/** Someone in the cast as a line: the photo, the name and the role; opens their page. */
export function CastLine({ person, onOpen }: CastLineProps): React.JSX.Element {
  const t = useT()
  return (
    <button
      type="button"
      onClick={onOpen}
      data-person={person.id}
      title={[person.name, person.character].filter(Boolean).join(' · ')}
      aria-label={[person.name, person.character, t('card.personWorks', { name: person.name })].filter(Boolean).join(', ')}
      className="title-person flex w-full min-w-0 items-center gap-[calc(var(--u)*16)] text-left"
    >
      <RoundPortrait profile={person.profile} size="line" />
      <span className="min-w-0 flex-1">
        <span className="title-person-name block truncate text-14 leading-5 font-semibold">{person.name}</span>
        {person.character ? <span className="block truncate text-12 leading-[18px] text-tx3">{person.character}</span> : null}
      </span>
    </button>
  )
}
