import { useState } from 'react'
import { useT } from '@/i18n'
import { left } from '@/lib/fmt'
import { titleWithoutYear } from '@shared/title'

import type { Progress } from '@shared/types'

interface ContinueCardProps {
  item: Progress
  onPlay: () => void
}

/** Something left half way, as on the TV: its cover beside the name, what is left and a white bar. */
export function ContinueCard({ item, onPlay }: ContinueCardProps): React.JSX.Element {
  const t = useT()
  const [failed, setFailed] = useState(false)
  const ratio = item.duration > 0 ? item.position / item.duration : 0
  const kind = item.kind === 'series' ? t('hero.kind.tv') : item.kind === 'vod' ? t('hero.kind.movie') : null

  return (
    <button
      type="button"
      onClick={onPlay}
      className="tile flex aspect-[2/1] w-[var(--wide-w)] gap-[clamp(12px,1vw,18px)] p-[clamp(10px,0.85vw,16px)] text-left"
    >
      <span className="h-full flex-none overflow-hidden rounded-[12px] bg-surf2" style={{ aspectRatio: '2 / 3' }}>
        {item.image && !failed ? (
          <img
            src={item.image}
            alt=""
            loading="lazy"
            decoding="async"
            draggable={false}
            onError={() => setFailed(true)}
            className="h-full w-full object-cover"
          />
        ) : null}
      </span>
      <span className="flex min-w-0 flex-1 flex-col justify-between py-1 pr-1">
        <span className="truncate text-[12.5px] font-semibold text-tx3">
          {[kind, item.sub].filter(Boolean).join(' · ') || ' '}
        </span>
        <span className="line-clamp-2 text-[clamp(15px,1.15vw,20px)] leading-tight font-semibold">
          {titleWithoutYear(item.title)}
        </span>
        <span className="flex flex-col gap-2 text-[12.5px] font-medium text-tx3">
          {left(item.position, item.duration, t)}
          <span className="flex h-[3px] overflow-hidden rounded-full bg-white/14">
            <span className="rounded-full bg-white" style={{ width: `${Math.round(ratio * 100)}%` }} />
          </span>
        </span>
      </span>
    </button>
  )
}
