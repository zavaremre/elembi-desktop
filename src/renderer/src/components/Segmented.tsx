interface SegmentedProps<Value extends string | number> {
  label: string
  options: { value: Value; text: string }[]
  value: Value
  onSelect: (value: Value) => void
  /** `quiet`: the chosen one on lighter glass rather than white, where the bar's chips already have a white one. */
  tone?: 'solid' | 'quiet'
}

const TONES = {
  solid: { button: 'px-4', on: 'bg-white font-semibold text-ink', off: 'font-medium text-white/75 hover:text-tx' },
  quiet: { button: 'px-3.5 font-semibold whitespace-nowrap', on: 'bg-white/18 text-tx', off: 'text-white/70 hover:text-tx' }
} as const

/** A row of options of which one is on, as the canvas draws them: the chosen one white on the dark well. */
export function Segmented<Value extends string | number>({ label, options, value, onSelect, tone = 'solid' }: SegmentedProps<Value>): React.JSX.Element {
  return (
    <div role="group" aria-label={label} className="flex h-10 items-center gap-0.5 self-start rounded-full bg-white/8 p-1">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={option.value === value}
          onClick={() => onSelect(option.value)}
          className={`h-8 rounded-full text-14 transition-colors ${TONES[tone].button} ${option.value === value ? TONES[tone].on : TONES[tone].off}`}
        >
          {option.text}
        </button>
      ))}
    </div>
  )
}
