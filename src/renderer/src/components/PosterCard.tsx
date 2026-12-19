import { useState } from 'react'
import { Art } from './Art'
import { TitleArt } from './TitleArt'
import type { TitleArtKind } from '@/lib/titleArt'
import { FavoriteButton } from './FavoriteButton'
import { useT, type Key } from '@/i18n'
import { score } from '@/lib/fmt'
import { titleWithoutYear } from '@shared/title'

type FlagTone = 'new' | 'live' | 'rec'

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
  /** Shown as an oversized outline numeral; only for genuine top-N rails. */
  rank?: number
  badge?: string
  /** Turkish dub or subtitled, when the provider says so. */
  audio?: 'dub' | 'sub' | null
  flag?: { text: string; tone: FlagTone }
  layout?: CardLayout
  /** Omitted where a card stands for something that cannot be favourited. */
  favorite?: boolean
  onToggleFavorite?: () => void
  onOpen: () => void
}

/** The provider rarely states this, so the badge appears only when it does. */
const AUDIO_BADGE: Record<'dub' | 'sub', Key> = { dub: 'badge.dub', sub: 'badge.sub' }

const FLAG_TONE: Record<FlagTone, string> = {
  new: 'text-white bg-black/55 backdrop-blur-md',
  live: 'text-white bg-live',
  rec: 'text-white bg-rec'
}

/**
 * 2:3 key-art card, as on the TV: a solid poster with the name under it in medium weight. Serves TMDB
 * movies, top-10 series and provider VOD alike; a provider's name is shown cleaned (displayTitle). A title
 * without artwork, or whose artwork will not load, is drawn as a typographic poster (TitleArt) and its name
 * is then not repeated under it.
 */
export function PosterCard({
  title,
  image,
  kind,
  pending = false,
  rating,
  meta,
  rank,
  badge,
  audio,
  flag,
  layout = 'rail',
  favorite,
  onToggleFavorite,
  onOpen
}: PosterCardProps): React.JSX.Element {
  const t = useT()
  const name = titleWithoutYear(title)
  const [failedImage, setFailedImage] = useState<string | null>(null)
  const drawn = !pending && (!image || failedImage === image)
  return (
    /*
     * A div holding two buttons, not one button holding another: the heart has
     * to be reachable on its own, and a nested button is neither valid nor
     * focusable.
     */
    <div className={`group relative ${layout === 'rail' ? 'w-[var(--poster-w)]' : 'w-full'}`}>
      <button type="button" onClick={onOpen} className="relative block w-full text-left">
        {rank ? (
          <span
            className="pointer-events-none absolute -left-2.5 bottom-[34px] z-3 font-disp text-[clamp(46px,4.6vw,70px)] leading-none font-bold tracking-[-0.06em] text-transparent"
            style={{ WebkitTextStroke: '2px rgba(255,255,255,.35)' }}
            aria-hidden="true"
          >
            {rank}
          </span>
        ) : null}

        <Art
          src={image}
          alt={name}
          shape="poster"
          className="lift"
          onError={() => setFailedImage(image)}
          fallback={pending ? null : <TitleArt name={title} kind={kind} note={audio ? t(AUDIO_BADGE[audio]) : null} />}
        >
          {flag ? (
            <span className={`absolute top-2.5 left-2.5 z-3 flex items-center gap-1.5 rounded-full px-2 py-[3px] text-[10.5px] font-semibold tracking-[0.03em] ${FLAG_TONE[flag.tone]}`}>
              {flag.tone === 'live' ? <i className="pulse" /> : null}
              {flag.text}
            </span>
          ) : null}
          {badge ? (
            <span className="absolute right-2.5 bottom-2.5 z-3 rounded-full bg-black/55 px-2 py-[3px] text-[10.5px] font-semibold backdrop-blur-md">
              {badge}
            </span>
          ) : null}
          {audio && !drawn ? (
            <span
              className="absolute bottom-2.5 left-2.5 z-3 rounded-full bg-black/55 px-2 py-[3px] text-[10.5px] font-semibold text-white backdrop-blur-md"
            >
              {t(AUDIO_BADGE[audio])}
            </span>
          ) : null}
        </Art>

        {/* The TV's two lines (browse/PosterCard.kt): the name at 18, then the rating in gold and a grey note at 15.
            The typographic poster already shows the name: the line keeps its height so rows stay level. */}
        <div aria-hidden={drawn || undefined} className={`mt-[calc(var(--u)*10)] ${drawn ? 'invisible' : ''} truncate text-[max(13px,calc(var(--u)*18))] font-medium text-white/70`}>{name}</div>
        <div className="mt-[calc(var(--u)*2)] flex items-center gap-[0.35em] text-[max(11.5px,calc(var(--u)*15))] font-medium text-white/55 tabular-nums">
          {rating ? <span className="text-gold">★ {score(rating, t)}</span> : null}
          {meta ? <span className="truncate">{meta}</span> : null}
        </div>
      </button>

      {onToggleFavorite ? <FavoriteButton active={Boolean(favorite)} onToggle={onToggleFavorite} /> : null}
    </div>
  )
}
