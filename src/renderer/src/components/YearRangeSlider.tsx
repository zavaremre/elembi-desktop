import type { CSSProperties } from 'react'
import { useT, type Key } from '@/i18n'
import { handleYears, isNarrowed, moveYear, yearRangeText, type YearBounds, type YearEnd, type YearRange } from '@/lib/yearRange'

const HANDLES: { end: YearEnd; key: Key }[] = [
  { end: 'from', key: 'filter.yearFrom' },
  { end: 'to', key: 'filter.yearTo' }
]

interface YearRangeSliderProps {
  bounds: YearBounds
  value: YearRange
  onChange: (value: YearRange) => void
}

/**
 * The years to list, as one line with a handle at each end: two range inputs laid over each other (.year-range), so
 * that each handle has the keyboard and the screen reader of a slider of its own.
 */
export function YearRangeSlider({ bounds, value, onChange }: YearRangeSliderProps): React.JSX.Element {
  const t = useT()
  const years = handleYears(value, bounds)
  const span = bounds.to - bounds.from
  const position = (year: number): number => (year - bounds.from) / span
  /* Two handles on one year: the one that still has somewhere to go lies on top. */
  const onTop: YearEnd = position(years.from) > 0.5 ? 'from' : 'to'

  return (
    <fieldset>
      <legend className="mb-2.5 flex w-full items-baseline justify-between gap-3 text-[13px] font-semibold text-tx2">
        {t('filter.year')}
        <span className="text-[14px] text-tx tabular-nums">{isNarrowed(value) ? yearRangeText(years) : t('filter.allYears')}</span>
      </legend>
      <div className="year-range" style={{ '--from': position(years.from), '--to': position(years.to) } as CSSProperties}>
        {HANDLES.map(({ end, key }) => (
          <input
            key={end}
            type="range"
            aria-label={t(key)}
            min={bounds.from}
            max={bounds.to}
            step={1}
            value={years[end]}
            onChange={(event) => onChange(moveYear(value, end, event.target.valueAsNumber, bounds))}
            className={end === onTop ? 'z-1' : ''}
          />
        ))}
      </div>
      <div className="mt-1.5 flex justify-between text-[12.5px] text-tx3 tabular-nums" aria-hidden="true">
        <span>{bounds.from}</span>
        <span>{bounds.to}</span>
      </div>
    </fieldset>
  )
}
