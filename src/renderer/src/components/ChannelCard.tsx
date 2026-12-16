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
  /** Shows the channel's guide where the page keeps it (Live TV's hero), without playing it. */
  onShowGuide?: () => void
}

/**
 * A live channel as the TV draws it: a solid card with the logo on its light plate, what is on now, and
 * how far in it is between its start and end times.
 */
export function ChannelCard({ channel, guide, layout = 'rail', onPlay, onShowGuide }: ChannelCardProps): React.JSX.Element {
  const t = useT()
  const now = guide?.now ?? null
  const next = guide?.next ?? null
  const progress = Math.round((guide?.progress ?? 0) * 100)

  return (
    <div className={`group relative ${layout === 'rail' ? 'w-[var(--wide-w)] flex-none' : 'w-full'}`}>
    <button
      type="button"
      onClick={onPlay}
      aria-label={`${channel.name}${now ? `, ${now.title}` : ''}`}
      className="tile flex aspect-[2/1] w-full flex-col justify-between p-[clamp(14px,1.25vw,22px)] text-left"
    >
      <span className="flex items-center justify-between gap-3">
        <span className="plate h-[clamp(34px,2.4vw,44px)] w-[clamp(60px,4.2vw,78px)] flex-none p-1">
          <ChannelLogo name={channel.name} logo={channel.logo} size={13} />
        </span>
        <span className="text-[13px] font-semibold text-tx3 tabular-nums">{channel.num}</span>
      </span>

      <span className="min-w-0">
        <span className="block truncate text-[clamp(15px,1.15vw,20px)] leading-tight font-semibold">
          {now?.title ?? channel.name}
        </span>
        {next ? (
          <span className="mt-1 block truncate text-[12.5px] font-medium text-tx3">
            {t('channel.next', { title: next.title })} · {clock(next.start)}
          </span>
        ) : now ? null : (
          <span className="mt-1 block truncate text-[12.5px] font-medium text-tx3">{t('card.noGuide')}</span>
        )}
      </span>

      {now ? (
        <span className="flex items-center gap-2.5 text-[12.5px] font-medium text-tx3 tabular-nums">
          {clock(now.start)}
          <span className="flex h-[3px] flex-1 overflow-hidden rounded-full bg-white/14">
            <span className="rounded-full bg-live" style={{ width: `${progress}%` }} />
          </span>
          {clock(now.stop)}
        </span>
      ) : (
        <span className="live-badge self-start">{t('badge.live')}</span>
      )}
    </button>
    {onShowGuide ? (
      <button
        type="button"
        onClick={onShowGuide}
        aria-label={t('live.showGuide', { name: channel.name })}
        title={t('live.showGuide', { name: channel.name })}
        className="absolute top-2.5 right-2.5 grid h-8 w-8 place-items-center rounded-full bg-black/55 text-tx opacity-0 backdrop-blur-md transition-opacity group-hover:opacity-100 focus-visible:opacity-100"
      >
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <rect x="3" y="4" width="18" height="17" rx="2" />
          <path d="M3 9h18M8 2v4M16 2v4" />
        </svg>
      </button>
    ) : null}
    </div>
  )
}
