import { useT } from '@/i18n'
import { SideSheet } from '../SideSheet'
import { CastLine } from './CastLine'
import type { CastMember } from '@shared/types'

interface CastSheetProps {
  open: boolean
  cast: readonly CastMember[]
  onClose: () => void
  onPerson: (person: { id: number; name: string }) => void
}

/** The whole cast, from the TMDB answer the page already has. */
export function CastSheet({ open, cast, onClose, onPerson }: CastSheetProps): React.JSX.Element {
  const t = useT()
  return (
    <SideSheet open={open} title={t('detail.castTitle')} note={t('detail.cast', { n: cast.length })} onClose={onClose}>
      <ul className="flex flex-col gap-4">
        {cast.map((person) => (
          <li key={person.id}>
            <CastLine person={person} onOpen={() => onPerson({ id: person.id, name: person.name })} />
          </li>
        ))}
      </ul>
    </SideSheet>
  )
}
