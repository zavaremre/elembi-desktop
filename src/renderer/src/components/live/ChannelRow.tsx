import { useT } from '@/i18n'
import { ChannelLogo } from '@/components/ChannelLogo'
import { nowNextAt } from '@/lib/recent'
import { timeLeft } from '@/lib/timeLeft'
import type { Channel, EpgEntry } from '@shared/types'

interface ChannelRowProps {
  id: string
  channel: Channel
  /** The channel's guide; undefined until it is read, empty when the channel has none. */
  entries: EpgEntry[] | undefined
  now: number
  /** The channel the page's right side shows. */
  isSelected: boolean
  /** The row the arrow keys stand on. */
  isActive: boolean
  index: number
  count: number
  /** Its distance from the top of the list, in px. */
  top: number
  onPick: () => void
  onWatch: () => void
}

/** One channel: its logo, what is on now with the channel and the time left, and its number. */
export function ChannelRow({ id, channel, entries, now, isSelected, isActive, index, count, top, onPick, onWatch }: ChannelRowProps): React.JSX.Element {
  const t = useT()
  const { now: programme, next, progress } = nowNextAt(entries ?? [], now)
  /* The channel's own name leads only when there is no programme to name; until the guide is read neither is known. */
  const title = programme?.title ?? channel.name

  return (
    <div
      id={id}
      role="option"
      aria-selected={isSelected}
      aria-setsize={count}
      aria-posinset={index + 1}
      data-active={isActive || undefined}
      onClick={onPick}
      onDoubleClick={onWatch}
      className="live-row"
      style={{ top: `${top}px` }}
    >
      <span className="plate h-[52px] w-[92px] flex-none rounded-[12px]">
        <ChannelLogo name={channel.name} logo={channel.logo} size={14} />
      </span>
      <span className="min-w-0 flex-1">
        {entries ? (
          <span className="block truncate text-14 leading-[20px] font-semibold" title={title}>
            {title}
          </span>
        ) : (
          <span aria-hidden="true" className="live-bone my-[3px] h-[14px] w-3/5" />
        )}
        <span className="flex h-[18px] items-center gap-2 text-12 text-tx3">
          {programme ? (
            <>
              <span className="truncate">{channel.name}</span>
              <span aria-hidden="true" className="live-dot" />
              <span className="flex-none tabular-nums">{timeLeft(programme.stop - now, t)}</span>
            </>
          ) : entries ? (
            <span className="truncate">{next ? t('live.nextUp', { title: next.title }) : t('card.noGuide')}</span>
          ) : (
            <span className="truncate">{channel.name}</span>
          )}
        </span>
        {programme ? (
          <span aria-hidden="true" className="mt-[7px] block h-[3px] overflow-hidden rounded-full bg-white/16">
            <span className="block h-full rounded-full bg-tx" style={{ width: `${progress * 100}%` }} />
          </span>
        ) : null}
      </span>
      <span className={`w-11 flex-none text-right max-[1279px]:w-8 text-14 tabular-nums ${isSelected ? 'text-tx' : 'text-tx3'}`}>{channel.num > 0 ? channel.num : null}</span>
    </div>
  )
}
