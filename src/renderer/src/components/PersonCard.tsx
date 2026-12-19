import { Art } from './Art'
import { useT } from '@/i18n'
import { poster } from '@/lib/img'

interface PersonCardProps {
  id: number
  name: string
  profile: string | null
  /** A photo address already made whole (a search hit's), used instead of [profile]. */
  photo?: string | null
  /** The role in a cast list, or what they are in on the trending row. */
  note?: string | null
  onOpen: () => void
}

/** The TV's person card (cards/PersonCard.kt): a 2:3 portrait, the name, and what they are known for or play. */
export function PersonCard({ id, name, profile, photo, note, onOpen }: PersonCardProps): React.JSX.Element {
  const t = useT()
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={t('card.personWorks', { name })}
      data-person={id}
      className="block w-[max(96px,calc(var(--u)*128))] text-left"
    >
      <Art src={photo ?? poster(profile, 'w185')} alt={name} shape="box" flat className="lift aspect-[2/3] w-full rounded-[calc(var(--u)*14)] shadow-[inset_0_0_0_1px_rgb(255_255_255/.1)]" />
      <div className="mt-[calc(var(--u)*8)] w-full truncate text-[max(12px,calc(var(--u)*15))] font-bold">{name}</div>
      {note ? <div className="w-full truncate text-[max(11px,calc(var(--u)*15))] text-white/55">{note}</div> : null}
    </button>
  )
}
