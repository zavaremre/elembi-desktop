import { useState } from 'react'
import { useT } from '@/i18n'
import { menuHandlers } from './CardMenu'
import { TitleTone } from './TitleTone'
import { left } from '@/lib/fmt'
import { titleWithoutYear } from '@shared/title'

import type { Progress } from '@shared/types'

interface ContinueCardProps {
  item: Progress
  onPlay: () => void
  /** Right click, Shift+F10 or the menu key: the card's own menu, where it should open. */
  onMenu?: (at: { x: number; y: number }, origin: HTMLElement) => void
}

/**
 * Something left half way, as the TV draws it (apps/tv-android cards/ContinueCard.kt): a 16:9 still with a
 * play disc, the progress under it in the brand red, the title, and what is left. Without a still (or one
 * that will not load) the title's tone stands in, wordless: its name is printed under the card already and
 * would run into the disc.
 */
export function ContinueCard({ item, onPlay, onMenu }: ContinueCardProps): React.JSX.Element {
  const t = useT()
  const [failed, setFailed] = useState(false)
  const ratio = item.duration > 0 ? Math.min(item.position / item.duration, 1) : 0
  const title = titleWithoutYear(item.title)

  return (
    <button
      type="button"
      onClick={onPlay}
      {...menuHandlers(onMenu)}
      aria-label={`${title}, ${left(item.position, item.duration, t)}`}
      aria-haspopup={onMenu ? 'menu' : undefined}
      className="block w-[max(200px,calc(var(--u)*288))] text-left"
    >
      <span className="lift relative grid aspect-video w-full place-items-center overflow-hidden rounded-[calc(var(--u)*14)] bg-surf shadow-[inset_0_0_0_1px_rgb(255_255_255/.1)]">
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
        <span className="relative z-2 grid h-[max(34px,calc(var(--u)*48))] w-[max(34px,calc(var(--u)*48))] place-items-center rounded-full border border-white/30 bg-[rgb(28_32_38/.95)]">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M7 4.5v15l12-7.5z" />
          </svg>
        </span>
      </span>
      <span className="mt-[calc(var(--u)*8)] flex h-[max(2px,calc(var(--u)*3))] overflow-hidden rounded-full bg-white/14">
        <span className="rounded-full bg-live" style={{ width: `${Math.round(ratio * 100)}%` }} />
      </span>
      <span className="mt-[calc(var(--u)*10)] block truncate text-[max(12.5px,calc(var(--u)*15))] font-bold">{title}</span>
      <span className="block truncate text-[max(11.5px,calc(var(--u)*15))] font-semibold text-white/70">{left(item.position, item.duration, t)}</span>
    </button>
  )
}
