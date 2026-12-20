import { useT } from '@/i18n'
import { useChipScroller } from '@/hooks/useChipScroller'

/** How wide each faded end is while the row can scroll that way, and the room kept round a chip for its focus ring. */
const FADE = 'calc(var(--u) * 72 + 24px)'
const RING_ROOM_PX = 8

interface ChipScrollerProps {
  label: string
  /** The chosen chip's key: the pressed chip is brought into sight when it changes (useChipScroller). */
  reveal?: string | number
  children: React.ReactNode
}

/**
 * A row of chips that scrolls sideways when they do not fit (useChipScroller): its ends fade and carry an arrow
 * button while there is more that way. Room round the chips keeps a focus ring whole; the row sits out into that
 * room so the chips still line up with the page's gutter.
 */
export function ChipScroller({ label, reveal, children }: ChipScrollerProps): React.JSX.Element {
  const t = useT()
  const { ref, edges, step, onKeyDown, onFocus, onPointerDown } = useChipScroller(reveal)
  const start = edges.overflowing && !edges.atStart
  const end = edges.overflowing && !edges.atEnd
  const mask = `linear-gradient(90deg, ${start ? `transparent 0, #000 ${FADE}` : '#000 0'}, ${end ? `#000 calc(100% - ${FADE}), transparent 100%` : '#000 100%'})`

  return (
    <div className="relative min-w-0 flex-1">
      <div
        ref={ref}
        role="group"
        aria-label={label}
        onKeyDown={onKeyDown}
        onFocus={onFocus}
        onPointerDown={onPointerDown}
        className="flex gap-[calc(var(--u)*10)] overflow-x-auto overflow-y-hidden [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        style={{
          margin: -RING_ROOM_PX,
          padding: RING_ROOM_PX,
          scrollPaddingInline: FADE,
          WebkitMaskImage: mask,
          maskImage: mask
        }}
      >
        {children}
      </div>
      {start ? <ScrollArrow side="start" label={t('chips.back')} onPress={() => step(-1)} /> : null}
      {end ? <ScrollArrow side="end" label={t('chips.forward')} onPress={() => step(1)} /> : null}
    </div>
  )
}

/**
 * The arrow over a faded end, for the pointer: the keyboard reaches every chip by Tab and the arrow keys, which bring
 * each into view, so the arrow stays out of the tab order and out of what a screen reader reads.
 */
function ScrollArrow({ side, label, onPress }: { side: 'start' | 'end'; label: string; onPress: () => void }): React.JSX.Element {
  return (
    <button
      type="button"
      tabIndex={-1}
      aria-hidden="true"
      title={label}
      // A press must not take the focus off the chip it is on.
      onMouseDown={(event) => event.preventDefault()}
      onClick={onPress}
      className={`absolute top-1/2 grid h-[max(32px,calc(var(--u)*44))] w-[max(32px,calc(var(--u)*44))] -translate-y-1/2 place-items-center rounded-full bg-surf2 text-tx shadow-[0_4px_16px_rgb(0_0_0/0.5)] transition-colors duration-150 hover:bg-white hover:text-ink ${
        side === 'start' ? 'left-0' : 'right-0'
      }`}
    >
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d={side === 'start' ? 'm15 6-6 6 6 6' : 'm9 6 6 6-6 6'} />
      </svg>
    </button>
  )
}
