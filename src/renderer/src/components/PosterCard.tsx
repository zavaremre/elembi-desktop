import { useState } from 'react'
import { Art } from './Art'
import { TitleArt } from './TitleArt'
import type { TitleArtKind } from '@/lib/titleArt'
import { FavoriteButton } from './FavoriteButton'
import { useT, type Key } from '@/i18n'
import { score } from '@/lib/fmt'
import { titleWithoutYear } from '@shared/title'

/** Rails size the card themselves; grid cells are sized by the grid. */
export type CardLayout = 'rail' | 'grid'

interface PosterCardProps {
  title: string
  image: string | null
  /** Film or series: the typographic poster's caption, where there is no artwork. */
  kind?: TitleArtKind
  /** The artwork is still being looked up: nothing is drawn, so the picture is not swapped under the viewer. */
  pending?: boolean
  rating?: number | null
  meta?: string | null
  /** What the list is ordered by, on a line of its own ("60 bin $"); null keeps the line while it is not known yet. */
  figure?: string | null
  /** One word on the picture's foot: "Series" in a row that mixes films and series, "Up next" in a film series. */
  badge?: string | null
  /** Turkish dub or subtitled, when the provider says so. */
  audio?: 'dub' | 'sub' | null
  layout?: CardLayout
  /** Omitted where a card stands for something that cannot be favourited. */
  favorite?: boolean
  onToggleFavorite?: () => void
  onOpen: () => void
}

/** The provider rarely states this, so the badge appears only when it does. */
const AUDIO_BADGE: Record<'dub' | 'sub', Key> = { dub: 'badge.dub', sub: 'badge.sub' }

/**
 * 2:3 key-art card (home board "02 · Vitrin"): a solid poster with the heart on its corner, the name under it
 * in medium weight, then the rating and a grey note. Serves TMDB titles and the provider's alike; a provider's
 * name is shown cleaned (displayTitle). A title without artwork, or whose artwork will not load, is drawn as a
 * typographic poster (TitleArt) and its name is then not repeated under it.
 */
export function PosterCard({
  title,
  image,
  kind,
  pending = false,
  rating,
  meta,
  figure,
  badge,
  audio,
  layout = 'rail',
  favorite,
  onToggleFavorite,
  onOpen
}: PosterCardProps): React.JSX.Element {
  const t = useT()
  const name = titleWithoutYear(title)
  const [failedImage, setFailedImage] = useState<string | null>(null)
  const drawn = !pending && (!image || failedImage === image)
  /* The typographic poster prints the audio in its own caption. */
  const badges = [badge, audio && !drawn ? t(AUDIO_BADGE[audio]) : null].filter((text): text is string => Boolean(text))
  return (
    /*
     * A div holding two buttons, not one button holding another: the heart has
     * to be reachable on its own, and a nested button is neither valid nor
     * focusable.
     */
    <div className={`lift-group relative ${layout === 'rail' ? 'w-[var(--poster-w)]' : 'w-full'}`}>
      <button type="button" onClick={onOpen} className="relative block w-full text-left">
        <Art
          src={image}
          alt={name}
          shape="poster"
          className="lift"
          onError={() => setFailedImage(image)}
          fallback={
            pending ? null : (
              <TitleArt name={title} kind={kind} note={audio ? t(AUDIO_BADGE[audio]) : null} hasCornerButton={Boolean(onToggleFavorite)} />
            )
          }
        >
          {badges.length > 0 ? (
            <span className="absolute bottom-2 left-2 z-3 flex gap-1.5">
              {badges.map((text) => (
                <span key={text} className="card-badge">
                  {text}
                </span>
              ))}
            </span>
          ) : null}
        </Art>

        {/* The typographic poster already shows the name: the line keeps its height so rows stay level. */}
        <div aria-hidden={drawn || undefined} className={`card-name mt-[calc(var(--u)*16)] ${drawn ? 'invisible' : ''}`}>{name}</div>
        <div className="card-meta mt-[calc(var(--u)*2.67)]">
          {rating ? (
            <span className="mr-[0.2em]">
              <span className="mr-[0.15em] text-[0.85em] text-gold" aria-hidden="true">★</span> <span className="font-semibold text-tx2">{score(rating, t)}</span>
            </span>
          ) : null}
          {/* The space is read aloud as well: without it a score and a year are one number. */}
          {rating && meta ? ' ' : null}
          {meta}
          {rating || meta ? null : '\u00a0'}
        </div>
        {figure === undefined ? null : <div className="card-meta">{figure ?? '\u00a0'}</div>}
      </button>

      {onToggleFavorite ? <FavoriteButton active={Boolean(favorite)} onToggle={onToggleFavorite} /> : null}
    </div>
  )
}
