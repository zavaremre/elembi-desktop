import { useT } from '@/i18n'
import { RoundPortrait } from './RoundPortrait'
import type { CastMember } from '@shared/types'

interface CastFaceProps {
  person: CastMember
  onOpen: () => void
}

/** Someone in the cast under their photo, as the series page's row has them. */
export function CastFace({ person, onOpen }: CastFaceProps): React.JSX.Element {
  const t = useT()
  return (
    <button
      type="button"
      onClick={onOpen}
      data-person={person.id}
      title={[person.name, person.character].filter(Boolean).join(' · ')}
      aria-label={[person.name, person.character, t('card.personWorks', { name: person.name })].filter(Boolean).join(', ')}
      className="title-person title-face"
    >
      <RoundPortrait profile={person.profile} size="face" />
      <span className="title-face-words">
        <span className="title-person-name block truncate text-14 leading-5 font-semibold">{person.name}</span>
        {person.character ? <span className="block truncate text-12 leading-[18px] text-tx3">{person.character}</span> : null}
      </span>
    </button>
  )
}
