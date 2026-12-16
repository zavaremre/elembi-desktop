import { Art } from './Art'
import { useT } from '@/i18n'
import { poster } from '@/lib/img'

interface PersonCardProps {
  id: number
  name: string
  profile: string | null
  /** The role in a cast list, or what they are in on the trending row. */
  note?: string | null
  onOpen: () => void
}

/**
 * A face in a circle with its name and a line of context under it, as the TV's cast row. A button rather than a div, because it
 * leads to the rest of their work — and a clickable div is unreachable by
 * keyboard.
 */
export function PersonCard({ id, name, profile, note, onOpen }: PersonCardProps): React.JSX.Element {
  const t = useT()
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={t('card.personWorks', { name })}
      className="group flex w-[clamp(110px,8.4vw,150px)] flex-col items-center rounded-[var(--radius-card)] text-center"
    >
      <Art src={poster(profile, 'w185')} alt={name} shape="box" className="lift-sm aspect-square w-full rounded-full" />
      <div className="mt-2.5 w-full truncate text-[14px] font-semibold">{name}</div>
      {note ? <div className="w-full truncate text-[12.5px] font-medium text-tx3">{note}</div> : null}
    </button>
  )
}
