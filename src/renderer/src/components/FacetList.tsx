import { useState } from 'react'
import { useT, type Key } from '@/i18n'
import type { Facet } from '@/lib/browseFilter'

/** Choices shown before "n more", without pushing the next list off screen. */
const SHOWN = 8

interface FacetListProps<Value extends string | number> {
  label: string
  /** Beside the label: how far the lookup behind the list has come. */
  note?: string | null
  facets: Facet<Value>[]
  /** Always in view, under the others. */
  last?: Facet<Value> | null
  /** The chosen one; null is "All". */
  value: Value | null
  /** What the button for the rest says; a list that never folds has none. */
  moreKey?: Extract<Key, 'filter.moreCountries' | 'filter.moreGenres'>
  onSelect: (value: Value | null) => void
}

/**
 * One facet as a list of which one is chosen (or none, "All"), with how many titles each has. The chosen one stays
 * in view when it sorts below the fold.
 */
export function FacetList<Value extends string | number>({
  label,
  note = null,
  facets,
  last = null,
  value,
  moreKey,
  onSelect
}: FacetListProps<Value>): React.JSX.Element {
  const t = useT()
  const [isExpanded, setIsExpanded] = useState(false)
  const shown = isExpanded ? facets : facets.filter((facet, i) => i < SHOWN || facet.value === value)
  const hidden = facets.length - shown.length
  const options: { value: Value | null; count: number | null; text: string }[] = [
    { value: null, count: null, text: t('filter.all') },
    ...[...shown, ...(last ? [last] : [])].map((facet) => ({ value: facet.value, count: facet.count, text: facet.label }))
  ]

  return (
    <fieldset>
      <legend className="mb-2.5 flex w-full items-baseline justify-between gap-3 text-14 font-semibold text-tx2">
        {label}
        {note ? <span className="font-medium text-tx3 tabular-nums">{note}</span> : null}
      </legend>
      <div className="-mt-1 flex flex-col">
        {options.map((option) => {
          const isOn = option.value === value
          return (
            <label
              key={option.value ?? 'all'}
              className={`flex min-h-8 cursor-pointer items-center gap-2.5 py-1 text-14 ${isOn ? 'text-tx' : 'text-tx2 hover:text-tx'}`}
            >
              <input type="radio" name={label} checked={isOn} onChange={() => onSelect(option.value)} className="peer sr-only" />
              <span
                className={`grid h-[18px] w-[18px] flex-none place-items-center rounded-full peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-tx ${
                  isOn ? 'border-[5px] border-tx' : 'border-[1.5px] border-white/30'
                }`}
                aria-hidden="true"
              />
              <span className="min-w-0 flex-1 leading-snug">{option.text}</span>
              {option.count === null ? null : (
                <span className="text-12 text-tx2 tabular-nums">{option.count.toLocaleString(t('locale'))}</span>
              )}
            </label>
          )
        })}
        {moreKey && (hidden > 0 || isExpanded) ? (
          <button
            type="button"
            onClick={() => setIsExpanded((open) => !open)}
            aria-expanded={isExpanded}
            className="mt-1 self-start text-14 font-semibold text-tx underline-offset-4 hover:underline"
          >
            {isExpanded ? t('filter.fewerGenres') : t(moreKey, { n: hidden })}
          </button>
        ) : null}
      </div>
    </fieldset>
  )
}
