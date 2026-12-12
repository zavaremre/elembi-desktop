import { useT, type Key } from '@/i18n'

interface SortSelectProps<T extends string> {
  value: T
  options: { value: T; key: Key }[]
  onChange: (value: T) => void
}

/** A page's order beside its title, as the canvas draws it: "Sırala · Puan". */
export function SortSelect<T extends string>({ value, options, onChange }: SortSelectProps<T>): React.JSX.Element {
  const t = useT()
  return (
    <label className="relative flex h-[38px] items-center gap-2 rounded-[10px] border border-line bg-surf pr-9 pl-3.5 text-[13px] font-semibold focus-within:border-tx/50">
      <span className="text-tx2">{t('filter.sort')}</span>
      <select
        value={value}
        onChange={(e) => onChange(options.find((option) => option.value === e.target.value)?.value ?? value)}
        className="appearance-none bg-transparent text-tx outline-none"
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {t(option.key)}
          </option>
        ))}
      </select>
      <svg
        width="14"
        height="14"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        className="pointer-events-none absolute right-3 text-tx2"
        aria-hidden="true"
      >
        <path d="m6 9 6 6 6-6" />
      </svg>
    </label>
  )
}
