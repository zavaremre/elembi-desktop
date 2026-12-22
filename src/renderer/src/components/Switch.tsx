interface SwitchProps {
  /** What it switches, for a screen reader; the row beside it says the same. */
  label: string
  isOn: boolean
  onChange: (isOn: boolean) => void
}

/** An on/off setting. White rather than red: red is kept for what is live. */
export function Switch({ label, isOn, onChange }: SwitchProps): React.JSX.Element {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={isOn}
      aria-label={label}
      onClick={() => onChange(!isOn)}
      className={`flex h-7 w-12 shrink-0 items-center rounded-full p-1 transition-colors duration-150 ${isOn ? 'bg-white' : 'bg-white/20 hover:bg-white/30'}`}
    >
      <span
        aria-hidden="true"
        className={`h-5 w-5 rounded-full transition-transform duration-150 motion-reduce:transition-none ${isOn ? 'translate-x-5 bg-ink' : 'bg-white'}`}
      />
    </button>
  )
}
