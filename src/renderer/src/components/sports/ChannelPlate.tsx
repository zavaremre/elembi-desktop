import { ChannelLogo } from '@/components/ChannelLogo'
import { shortChannelName } from '@/lib/channels'
import type { Channel } from '@shared/types'

interface ChannelPlateProps {
  channel: Channel
  onPlay: () => void
}

/**
 * A channel in the page's row of them: its logo on a light plate with its name under it, as a broadcaster's channels
 * share one logo. Two lines, so a long name keeps the number it ends in.
 */
export function ChannelPlate({ channel, onPlay }: ChannelPlateProps): React.JSX.Element {
  return (
    <button type="button" onClick={onPlay} aria-label={channel.name} title={channel.name} className="w-[var(--plate-w)] flex-none self-start rounded-[16px]">
      <span className="plate lift-sm block aspect-[144/84] w-full rounded-[16px]">
        <ChannelLogo name={channel.name} logo={channel.logo} size={28} />
      </span>
      <span className="clamped-title mt-2.5 line-clamp-2 px-1 text-center text-14 leading-[18px] font-semibold text-balance text-tx">{shortChannelName(channel.name)}</span>
    </button>
  )
}
