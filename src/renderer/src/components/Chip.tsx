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
  onPress: () => void
}

/**
 * One chip of a sideways row (ChipScroller), as the TV's sport chips (apps/tv-android sport/SportPage.kt sportChip): a
 * 50 px pill with a picture or a mark, its name and its count, white when chosen and lighter glass under the pointer. A
 * toggle button, reached by Tab and the arrow keys (useChipScroller). The Sport page's sports and a series' seasons.
 */
export function Chip({ label, count, spoken, art = null, mark = null, pressed, onPress }: ChipProps): React.JSX.Element {
  return (
    <button
      type="button"
      // The row's arrow keys move between the buttons marked so (useChipScroller CHIP_ATTRIBUTE).
      data-chip=""
      aria-pressed={pressed}
      aria-label={spoken}
      onClick={onPress}
      className={`group/chip flex h-[max(36px,calc(var(--u)*50))] flex-none items-center gap-[calc(var(--u)*10)] rounded-full pr-[calc(var(--u)*18)] text-[max(13.5px,calc(var(--u)*19))] whitespace-nowrap transition-colors duration-150 ${
        art ? 'pl-[calc(var(--u)*10)]' : 'pl-[calc(var(--u)*18)]'
      } ${pressed ? 'bg-white font-semibold text-ink' : 'bg-white/10 font-medium text-tx hover:bg-white/20'}`}
    >
      {art ? <img src={art} alt="" draggable={false} className="h-[max(22px,calc(var(--u)*30))] w-[max(22px,calc(var(--u)*30))] rounded-full object-cover" /> : null}
      {mark}
      <span aria-hidden="true">{label}</span>
      {count !== undefined ? (
        <span
          aria-hidden="true"
          className={`text-[max(12px,calc(var(--u)*16))] font-semibold tabular-nums ${pressed ? 'text-ink/55' : 'text-white/55 group-hover/chip:text-white/75'}`}
        >
          {count}
        </span>
      ) : null}
    </button>
  )
}
