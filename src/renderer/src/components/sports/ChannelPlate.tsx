import { ChannelLogo } from '@/components/ChannelLogo'
import { shortChannelName } from '@/lib/channels'
import type { Channel } from '@shared/types'

interface ChannelPlateProps {
  channel: Channel
  onPlay: () => void
}

/** A channel in the page's row of them: its logo on a light plate, or its name where the provider sends none. */
export function ChannelPlate({ channel, onPlay }: ChannelPlateProps): React.JSX.Element {
  return (
    <button type="button" onClick={onPlay} aria-label={channel.name} title={channel.name} className="w-[var(--plate-w)] flex-none rounded-[16px]">
      <span className="plate lift-sm block aspect-[144/84] w-full rounded-[16px]">
        <ChannelLogo
          name={channel.name}
          logo={channel.logo}
          size={16}
          fallback={
            <span aria-hidden="true" className="absolute inset-0 grid place-items-center px-2">
              <span className="clamped-title line-clamp-2 text-center text-16 leading-[18px] font-extrabold text-balance text-ink">{shortChannelName(channel.name)}</span>
            </span>
          }
        />
      </span>
    </button>
  )
}
