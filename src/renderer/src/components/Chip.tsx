interface ChipProps {
  label: string
  /** How many cards it leads to, shown after the label; none for a chip with no count. */
  count?: string
  /** What a screen reader says for it, the count in words. */
  spoken: string
  /** A picture in a circle (a sport's, sportArt.ts), or a small mark such as the live dot. */
  art?: string | null
  mark?: React.ReactNode
  pressed: boolean
  /** `large`: the 40 px chip of the Sport page's board, its picture nearly as tall as the chip. */
  size?: 'regular' | 'large'
  onPress: () => void
}

type ChipSize = NonNullable<ChipProps['size']>

const BOX: Record<ChipSize, string> = {
  regular: 'h-[max(36px,calc(var(--u)*50))] gap-[calc(var(--u)*10)] pr-[calc(var(--u)*18)]',
  large: 'h-10 gap-2 pr-3.5 font-semibold'
}
const START: Record<ChipSize, { art: string; plain: string }> = {
  regular: { art: 'pl-[calc(var(--u)*10)]', plain: 'pl-[calc(var(--u)*18)]' },
  large: { art: 'pl-1.5', plain: 'pl-3.5' }
}
const PICTURE: Record<ChipSize, string> = {
  regular: 'h-[max(22px,calc(var(--u)*30))] w-[max(22px,calc(var(--u)*30))]',
  large: 'size-7'
}
const GROUND: Record<ChipSize, { on: string; off: string }> = {
  regular: { on: 'bg-white font-semibold text-ink', off: 'bg-white/10 font-medium text-tx hover:bg-white/20' },
  large: { on: 'bg-tx text-ink', off: 'bg-white/7 text-tx hover:bg-white/14' }
}
const COUNT: Record<ChipSize, { box: string; on: string; off: string }> = {
  regular: { box: 'text-12 font-semibold', on: 'text-ink/55', off: 'text-white/55 group-hover/chip:text-white/75' },
  large: { box: 'text-14 font-medium', on: 'text-ink/70', off: 'text-tx/70' }
}

/**
 * One chip of a sideways row (ChipScroller), as the TV's sport chips (apps/tv-android sport/SportPage.kt sportChip): a
 * 50 px pill with a picture or a mark, its name and its count, white when chosen and lighter glass under the pointer. A
 * toggle button, reached by Tab and the arrow keys (useChipScroller). The Sport page's sports and a series' seasons.
 */
export function Chip({ label, count, spoken, art = null, mark = null, pressed, size = 'regular', onPress }: ChipProps): React.JSX.Element {
  const state = pressed ? 'on' : 'off'
  return (
    <button
      type="button"
      // The row's arrow keys move between the buttons marked so (useChipScroller CHIP_ATTRIBUTE).
      data-chip=""
      aria-pressed={pressed}
      aria-label={spoken}
      onClick={onPress}
      className={`group/chip flex flex-none items-center rounded-full text-14 whitespace-nowrap transition-colors duration-150 ${BOX[size]} ${START[size][art ? 'art' : 'plain']} ${GROUND[size][state]}`}
    >
      {art ? <img src={art} alt="" draggable={false} className={`rounded-full object-cover ${PICTURE[size]}`} /> : null}
      {mark}
      <span aria-hidden="true">{label}</span>
      {count !== undefined ? (
        <span aria-hidden="true" className={`tabular-nums ${COUNT[size].box} ${COUNT[size][state]}`}>
          {count}
        </span>
      ) : null}
    </button>
  )
}
