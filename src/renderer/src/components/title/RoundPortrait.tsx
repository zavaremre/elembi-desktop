import { Art } from '../Art'
import { PersonPlaceholder } from '../PersonPlaceholder'
import { poster } from '@/lib/img'

interface RoundPortraitProps {
  /** TMDB's path of the photo. */
  profile: string | null
  /** `line`: 48 px beside a name; `face`: 100 px over one. */
  size: 'line' | 'face'
}

const SIZE: Record<RoundPortraitProps['size'], string> = {
  line: 'size-[max(44px,calc(var(--u)*64))]',
  face: 'size-[calc(var(--u)*133.33)]'
}
/* The figure drawn for a 2:3 portrait, cut around its head and shoulders. */
const FIGURE_IN_A_CIRCLE = '0 18 96 96'

/** Someone's photo in a circle, on the title pages; the name beside it says who it is. */
export function RoundPortrait({ profile, size }: RoundPortraitProps): React.JSX.Element {
  return (
    <Art
      src={poster(profile, size === 'face' ? 'w342' : 'w185')}
      alt=""
      shape="box"
      flat
      fallback={<PersonPlaceholder viewBox={FIGURE_IN_A_CIRCLE} />}
      className={`title-portrait flex-none rounded-full ${SIZE[size]}`}
    />
  )
}
