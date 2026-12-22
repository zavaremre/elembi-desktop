import { useState } from 'react'
import { useT } from '@/i18n'
import { menuHandlers } from './CardMenu'
import { TitleTone } from './TitleTone'
import { left } from '@/lib/fmt'
import { titleWithoutYear } from '@shared/title'
import { isFinished } from '@shared/watched'
import type { CardLayout } from './PosterCard'
import type { Progress } from '@shared/types'

interface ContinueCardProps {
  item: Progress
  layout?: CardLayout
  onPlay: () => void
  /** Right click, Shift+F10 or the menu key: the card's own menu, where it should open. */
  onMenu?: (at: { x: number; y: number }, origin: HTMLElement) => void
}

/**
 * Something left half way, or on the history's own page seen to its end (home board "02 · Vitrin"): a 16:9
 * still with a play disc and, along its foot, how far it got in the brand red; under it the title, and what is
 * left. Without a still (or one that will not load) the title's tone stands in, wordless: its name is printed
 * under the card already and would run into the disc.
 */
export function ContinueCard({ item, layout = 'rail', onPlay, onMenu }: ContinueCardProps): React.JSX.Element {
  const t = useT()
  const [failed, setFailed] = useState(false)
  const ratio = item.duration > 0 ? Math.min(item.position / item.duration, 1) : 0
  const title = titleWithoutYear(item.title)
  const state = isFinished(item) ? t('card.watched') : left(item.position, item.duration, t)
  /* The whole history lists every episode of a series under the one name, so there each says which it is. */
  const episode = layout === 'grid' && item.kind === 'series' ? item.sub : undefined
  const note = [state, episode].filter(Boolean).join(' · ')

  return (
    <button
      type="button"
      onClick={onPlay}
      {...menuHandlers(onMenu)}
      aria-label={`${title}, ${note}`}
      aria-haspopup={onMenu ? 'menu' : undefined}
      className={`block text-left ${layout === 'rail' ? 'w-[var(--recent-w)]' : 'w-full'}`}
    >
      <span className="lift relative grid aspect-video w-full place-items-center overflow-hidden rounded-[var(--radius-card)] bg-surf">
        {item.image && !failed ? (
          <img
            src={item.image}
            alt=""
            loading="lazy"
            decoding="async"
            draggable={false}
            onError={() => setFailed(true)}
            className="absolute inset-0 h-full w-full object-cover"
          />
        ) : (
          <TitleTone name={item.title} />
        )}
        <span className="play-disc relative z-2">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" className="ml-0.5" aria-hidden="true">
            <path d="M7 4.5v15l12-7.5z" />
          </svg>
        </span>
        <span className="card-progress">
          <span style={{ width: `${Math.round(ratio * 100)}%` }} />
        </span>
      </span>
      <span className="card-name mt-[calc(var(--u)*16)]">{title}</span>
      <span className="card-meta mt-[calc(var(--u)*2.67)]">{note}</span>
    </button>
  )
}
