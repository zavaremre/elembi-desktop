import { ChannelLogo } from './ChannelLogo'
import type { Channel } from '@shared/types'

interface LiveChannelRowProps {
  channel: Channel
  /** The channel the third column is showing. */
  active: boolean
  /** The pointer or the keyboard reached it: the guide column follows. */
  onPreview: () => void
  onPlay: () => void
}

/**
 * A channel in the Live TV page's middle column: its logo small on a light
 * plate, its name and number. Reaching it shows its guide beside the list;
 * pressing it plays, as on the TV, where moving the remote does the one and
 * the select button the other.
 */
export function LiveChannelRow({ channel, active, onPreview, onPlay }: LiveChannelRowProps): React.JSX.Element {
  return (
    <button
      type="button"
      data-channel={channel.id}
      onClick={onPlay}
      onMouseEnter={onPreview}
      onFocus={onPreview}
      className={`flex h-[66px] w-full flex-none items-center gap-3.5 rounded-[12px] px-3 text-left transition-colors ${
        active ? 'bg-white/8' : 'hover:bg-white/6'
      }`}
    >
      <span className="flex h-[52px] w-[78px] flex-none items-center justify-center overflow-hidden rounded-[9px] bg-plate px-2.5 py-2">
        <ChannelLogo name={channel.name} logo={channel.logo} size={16} />
      </span>
      <span className="min-w-0 flex-1 truncate text-[15.5px] font-bold text-tx">{channel.name}</span>
      <span className="text-[12px] text-tx3 tabular-nums">{channel.num}</span>
    </button>
  )
}
