interface SegmentedProps<Value extends string | number> {
  label: string
  options: { value: Value; text: string }[]
  value: Value
  onSelect: (value: Value) => void
}

/** A row of options of which one is on, as the canvas draws them: the chosen one white on the dark well. */
export function Segmented<Value extends string | number>({ label, options, value, onSelect }: SegmentedProps<Value>): React.JSX.Element {
  return (
    <div role="group" aria-label={label} className="flex h-10 items-center gap-0.5 self-start rounded-full bg-white/8 p-1">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={option.value === value}
          onClick={() => onSelect(option.value)}
          className={`h-8 rounded-full px-4 text-[13.5px] transition-colors ${
            option.value === value ? 'bg-white font-semibold text-ink' : 'font-medium text-white/75 hover:text-tx'
          }`}
        >
          {option.text}
        </button>
      ))}
    </div>
  )
}
