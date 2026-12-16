import { ChannelLogo } from './ChannelLogo'
import { useT } from '@/i18n'
import { clock } from '@/lib/fmt'

import type { CardLayout } from './PosterCard'
import type { Channel, NowNext } from '@shared/types'

interface ChannelCardProps {
  channel: Channel
  guide: NowNext | null
  layout?: CardLayout
  onPlay: () => void
  /** The pointer rests on the card: Live TV's hero follows it, as it follows focus on the TV. */
  onHover?: () => void
}

/**
 * A channel as the TV's card (apps/tv-android cards/ChannelTile.kt, 316 x 262): its logo on the light
 * plate and its number, the channel's name, what it airs now with the hours, and how far it has run, grey
 * at rest and the brand red under the pointer.
 */
export function ChannelCard({ channel, guide, layout = 'rail', onPlay, onHover }: ChannelCardProps): React.JSX.Element {
  const t = useT()
  const now = guide?.now ?? null
  const hours = now ? `${clock(now.start)} – ${clock(now.stop)}` : null

  return (
    <button
      type="button"
      onClick={onPlay}
      onMouseEnter={onHover}
      onFocus={onHover}
      aria-label={[channel.name, now?.title ?? t('card.noGuide'), hours].filter(Boolean).join(', ')}
      className={`group/tile flex h-[max(200px,calc(var(--u)*262))] flex-col rounded-[var(--radius-card)] bg-surf px-[calc(var(--u)*22)] py-[calc(var(--u)*20)] text-left transition-[transform,background-color,box-shadow] duration-150 hover:scale-[1.035] hover:bg-surf2 hover:shadow-[0_0_0_calc(var(--u)*4)_#fff] ${
        layout === 'rail' ? 'w-[var(--wide-w)] flex-none' : 'w-full'
      }`}
    >
      <span className="flex items-start justify-between gap-3">
        <span className="plate h-[calc(var(--u)*90)] min-h-[60px] w-[calc(var(--u)*160)] min-w-[106px] flex-none rounded-[calc(var(--u)*12)] p-[calc(var(--u)*10)]">
          <ChannelLogo name={channel.name} logo={channel.logo} size={14} />
        </span>
        <span className="text-[max(12px,calc(var(--u)*16))] font-semibold text-white/55 tabular-nums">{channel.num}</span>
      </span>
      <span className="mt-[calc(var(--u)*10)] block truncate text-[max(12px,calc(var(--u)*16.5))] font-semibold text-white/70">{channel.name}</span>
      <span className="flex-1" />
      <span className="block truncate text-[max(14px,calc(var(--u)*20))] font-semibold">{now?.title ?? t('card.noGuide')}</span>
      {hours ? <span className="mt-[calc(var(--u)*6)] block text-[max(12px,calc(var(--u)*16))] font-medium text-white/55 tabular-nums">{hours}</span> : null}
      <span className={`mt-[calc(var(--u)*14)] flex h-[max(3px,calc(var(--u)*4))] overflow-hidden rounded-full bg-white/10 ${now ? '' : 'invisible'}`}>
        <span className="rounded-full bg-white/70 group-hover/tile:bg-live" style={{ width: `${Math.round((guide?.progress ?? 0) * 100)}%` }} />
      </span>
    </button>
  )
}
