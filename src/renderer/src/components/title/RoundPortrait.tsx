import { Art } from '../Art'
import { PersonPlaceholder } from '../PersonPlaceholder'
import { poster } from '@/lib/img'

/* The figure drawn for a 2:3 portrait, cut around its head and shoulders. */
const FIGURE_IN_A_CIRCLE = '0 18 96 96'

/** Someone's photo (TMDB's path of it) in a circle, on the title pages; the name beside it says who it is. */
export function RoundPortrait({ profile }: { profile: string | null }): React.JSX.Element {
  return (
    <Art
      src={poster(profile, 'w185')}
      alt=""
      shape="box"
      flat
      fallback={<PersonPlaceholder viewBox={FIGURE_IN_A_CIRCLE} />}
      className="title-portrait size-[calc(var(--u)*64)] flex-none rounded-full"
    />
  )
}
