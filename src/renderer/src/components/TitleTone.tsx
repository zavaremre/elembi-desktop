import { titleWithoutYear } from '@shared/title'
import { titleArtBackground } from '@/lib/titleArt'

interface TitleToneProps {
  /** The provider's name: the tone is the one its typographic poster has (TitleArt). */
  name: string
}

/**
 * The tone of a title without artwork, wordless, filling its parent: a title page's or the hero's picture
 * where there is none, in the same colour as the title's card, the name being printed there already.
 */
export function TitleTone({ name }: TitleToneProps): React.JSX.Element {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-1"
      style={{ backgroundImage: titleArtBackground(titleWithoutYear(name)) }}
    />
  )
}
