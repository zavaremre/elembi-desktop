import { teamInitials } from '@/lib/teamInitials'

/*
 * The letters by the crest's own width (cqw), so they fill a 20 px crest and a 117 px one alike; two letters have
 * room to be larger than three. Below 9 px nothing is read, so they do not shrink past it.
 */
const TWO_LETTERS = 'text-[max(9px,42cqw)]'
const THREE_LETTERS = 'text-[max(9px,32cqw)]'

interface LettersCrestProps {
  name: string
  /** The most letters it has room for: two in a line of text, three on a card's field. */
  letters: 2 | 3
  /** Its size, as width and height classes. */
  className: string
}

/** A side without a crest: its letters on the light plate the crests stand on, or a plain shield for a name with none. */
export function LettersCrest({ name, letters, className }: LettersCrestProps): React.JSX.Element {
  const initials = teamInitials(name, letters)
  return (
    <span aria-hidden="true" className={`@container grid flex-none place-items-center rounded-full bg-plate text-ink ${className}`}>
      {initials ? (
        <span className={`leading-none font-extrabold whitespace-nowrap ${initials.length > 2 ? THREE_LETTERS : TWO_LETTERS}`}>{initials}</span>
      ) : (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="size-1/2">
          <path d="M12 3 5 5.5V11c0 4.6 2.9 8.2 7 10 4.1-1.8 7-5.4 7-10V5.5z" />
        </svg>
      )}
    </span>
  )
}
