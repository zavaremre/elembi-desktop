import { useId, useState } from 'react'
import type { KeyboardEvent } from 'react'
import { useT } from '@/i18n'
import { useFixedRows } from '@/hooks/useFixedRows'
import { useRowGuide } from '@/hooks/useRowGuide'
import type { ChannelGroup } from '@/lib/liveGroups'
import type { Channel } from '@shared/types'
import { ChannelRow } from './ChannelRow'

/** One height at every window size: the list's window maths and the rows' CSS share it. */
const ROW_HEIGHT = 76
/** Rows drawn past each edge, so a fast scroll does not show an empty list. */
const OVERSCAN = 5

interface ChannelListProps {
  group: ChannelGroup
  selectedId: number | null
  now: number
  onPick: (channel: Channel) => void
  onWatch: (channel: Channel) => void
}

/**
 * The open group's channels. A group may hold a thousand, so only the rows near the window are drawn and only the
 * guide of those in it is read. One stop for Tab: the arrows move along the rows without opening anything, Enter or
 * Space picks the one they stand on, and Enter on the picked channel plays it in full.
 */
export function ChannelList({ group, selectedId, now, onPick, onWatch }: ChannelListProps): React.JSX.Element {
  const t = useT()
  const listId = useId()
  const { channels } = group
  const count = channels.length
  const selectedIndex = channels.findIndex((channel) => channel.id === selectedId)
  const [activeId, setActiveId] = useState<number | null>(null)
  const { scrollerRef, inView, show } = useFixedRows({ rowHeight: ROW_HEIGHT, count, startAt: Math.max(0, selectedIndex) })
  const guide = useRowGuide(channels.slice(...inView).map((channel) => channel.id), now)

  const movedTo = activeId === null ? -1 : channels.findIndex((channel) => channel.id === activeId)
  const activeIndex = Math.max(0, movedTo >= 0 ? movedTo : selectedIndex)
  const from = Math.max(0, inView[0] - OVERSCAN)
  const to = Math.min(count, inView[1] + OVERSCAN)
  const rowId = (channel: Channel): string => `${listId}-${channel.id}`

  const pick = (channel: Channel): void => {
    setActiveId(channel.id)
    onPick(channel)
  }

  const moveTo = (index: number): void => {
    const next = Math.min(count - 1, Math.max(0, index))
    setActiveId(channels[next]?.id ?? null)
    show(next)
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    if (event.altKey || event.ctrlKey || event.metaKey) return
    const channel = channels[activeIndex]
    const page = Math.max(1, inView[1] - inView[0] - 2)
    switch (event.key) {
      case 'ArrowDown':
        moveTo(activeIndex + 1)
        break
      case 'ArrowUp':
        moveTo(activeIndex - 1)
        break
      case 'PageDown':
        moveTo(activeIndex + page)
        break
      case 'PageUp':
        moveTo(activeIndex - page)
        break
      case 'Home':
        moveTo(0)
        break
      case 'End':
        moveTo(count - 1)
        break
      case 'Enter':
      case ' ':
        /* A held key repeats: the pick must not turn into full screen by itself. */
        if (channel && !event.repeat) {
          if (event.key === 'Enter' && channel.id === selectedId) onWatch(channel)
          else pick(channel)
        }
        break
      default:
        return
    }
    event.preventDefault()
  }

  const active = channels[activeIndex]
  const isActiveDrawn = activeIndex >= from && activeIndex < to

  return (
    <div
      ref={scrollerRef}
      role="listbox"
      tabIndex={0}
      aria-label={`${group.title}, ${t('live.channelCount', { n: count })}`}
      aria-activedescendant={active && isActiveDrawn ? rowId(active) : undefined}
      onKeyDown={handleKeyDown}
      className="live-channels live-scroll"
    >
      <div role="presentation" className="relative" style={{ height: `${count * ROW_HEIGHT}px` }}>
        {channels.slice(from, to).map((channel, offset) => {
          const index = from + offset
          return (
            <ChannelRow
              key={channel.id}
              id={rowId(channel)}
              channel={channel}
              entries={guide.get(channel.id)}
              now={now}
              isSelected={channel.id === selectedId}
              isActive={index === activeIndex}
              index={index}
              count={count}
              top={index * ROW_HEIGHT}
              onPick={() => pick(channel)}
              onWatch={() => onWatch(channel)}
            />
          )
        })}
      </div>
    </div>
  )
}
