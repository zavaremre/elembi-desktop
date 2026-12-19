import { ChannelLogo } from './ChannelLogo'
import { useT } from '@/i18n'
import { menuHandlers } from './CardMenu'
import { clock } from '@/lib/fmt'

import type { Channel, NowNext } from '@shared/types'

interface RecentChannelCardProps {
  channel: Channel
  guide: NowNext | null
  onPlay: () => void
  /** Right click, Shift+F10 or the menu key: the card's own menu, where it should open. */
  onMenu?: (at: { x: number; y: number }, origin: HTMLElement) => void
}

/**
 * A channel played lately, in "Recently watched" beside the titles to pick up again (apps/tv-android
 * cards/RecentChannelCard.kt), drawn to the continue card so the two line up: the logo on its light plate
 * with the LIVE chip in a solid 16:9 frame, how far the programme on now has run, the channel's name, and
 * what it airs with its hours.
 */
export function RecentChannelCard({ channel, guide, onPlay, onMenu }: RecentChannelCardProps): React.JSX.Element {
  const t = useT()
  const now = guide?.now ?? null
  const airing = now ? `${now.title} · ${clock(now.start)} – ${clock(now.stop)}` : t('card.noGuide')

  return (
    <button
      type="button"
      onClick={onPlay}
      {...menuHandlers(onMenu)}
      aria-label={`${channel.name}, ${airing}`}
      aria-haspopup={onMenu ? 'menu' : undefined}
      className="block w-[max(200px,calc(var(--u)*288))] text-left"
    >
      <span className="lift relative grid aspect-video w-full place-items-center overflow-hidden rounded-[calc(var(--u)*14)] bg-surf shadow-[inset_0_0_0_1px_rgb(255_255_255/.1)]">
        <span className="plate h-[max(60px,calc(var(--u)*90))] w-[max(106px,calc(var(--u)*160))] rounded-[calc(var(--u)*12)]">
          <ChannelLogo name={channel.name} logo={channel.logo} size={14} />
        </span>
        <span className="live-badge absolute top-[calc(var(--u)*12)] left-[calc(var(--u)*12)]">
          <i className="block h-[5px] w-[5px] rounded-full bg-white" aria-hidden="true" />
          {t('badge.live')}
        </span>
      </span>
      <span className={`mt-[calc(var(--u)*8)] flex h-[max(2px,calc(var(--u)*3))] overflow-hidden rounded-full bg-white/14 ${now ? '' : 'invisible'}`}>
        <span className="rounded-full bg-live" style={{ width: `${Math.round((guide?.progress ?? 0) * 100)}%` }} />
      </span>
      <span className="mt-[calc(var(--u)*10)] block truncate text-[max(12.5px,calc(var(--u)*15))] font-bold">{channel.name}</span>
      <span className="block truncate text-[max(11.5px,calc(var(--u)*15))] font-semibold text-white/70">{airing}</span>
    </button>
  )
}
