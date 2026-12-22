import { ChannelLogo } from './ChannelLogo'
import { useT } from '@/i18n'
import { menuHandlers } from './CardMenu'
import { clock } from '@/lib/fmt'

import type { CardLayout } from './PosterCard'
import type { Channel, NowNext } from '@shared/types'

interface RecentChannelCardProps {
  channel: Channel
  guide: NowNext | null
  layout?: CardLayout
  onPlay: () => void
  /** Right click, Shift+F10 or the menu key: the card's own menu, where it should open. */
  onMenu?: (at: { x: number; y: number }, origin: HTMLElement) => void
}

/**
 * A channel played lately, in "Recently watched" beside the titles to pick up again (home board
 * "02 · Vitrin"), drawn to the continue card so the two line up: the logo on a light 16:9 plate with the LIVE
 * badge, along its foot how far the programme on now has run, then the channel's name, and what it airs with
 * its hours.
 */
export function RecentChannelCard({ channel, guide, layout = 'rail', onPlay, onMenu }: RecentChannelCardProps): React.JSX.Element {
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
      className={`block text-left ${layout === 'rail' ? 'w-[var(--recent-w)]' : 'w-full'}`}
    >
      <span className="plate lift aspect-video w-full rounded-[var(--radius-card)]">
        <span className="relative grid h-[52%] w-[44%] place-items-center">
          <ChannelLogo name={channel.name} logo={channel.logo} size={22} isFramed />
        </span>
        <span className="card-badge is-live absolute top-2.5 left-2.5">{t('badge.live')}</span>
        {now ? (
          <span className="card-progress">
            <span style={{ width: `${Math.round((guide?.progress ?? 0) * 100)}%` }} />
          </span>
        ) : null}
      </span>
      <span className="card-name mt-[calc(var(--u)*16)]">{channel.name}</span>
      <span className="card-meta mt-[calc(var(--u)*2.67)]">{airing}</span>
    </button>
  )
}
