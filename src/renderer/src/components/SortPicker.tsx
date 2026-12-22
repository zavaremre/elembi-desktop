import { Segmented } from './Segmented'
import { useT, type Key } from '@/i18n'
import { FIRST_DIRECTION, type SortChoice, type SortDirection, type SortField } from '@/lib/browseFilter'

const FIELD_KEYS: Record<SortField, Key> = {
  added: 'browse.newest',
  score: 'filter.sort.score',
  name: 'browse.byName',
  budget: 'browse.byBudget'
}

const HIGH_LOW: Record<SortDirection, Key> = { desc: 'sort.highest', asc: 'sort.lowest' }

const DIRECTION_KEYS: Record<SortField, Record<SortDirection, Key>> = {
  added: { desc: 'sort.newestFirst', asc: 'sort.oldestFirst' },
  score: HIGH_LOW,
  name: { asc: 'sort.aToZ', desc: 'sort.zToA' },
  budget: HIGH_LOW
}

interface SortPickerProps {
  /** What the page's titles can be ordered by. */
  fields: readonly SortField[]
  value: SortChoice
  /** How far the lookup behind the chosen order has come. */
  note: string | null
  onChange: (value: SortChoice) => void
}

/** Both ways an order runs, the usual one first. */
const directionsOf = (field: SortField): SortDirection[] => (FIRST_DIRECTION[field] === 'asc' ? ['asc', 'desc'] : ['desc', 'asc'])

/** What the titles are ordered by, and which way. "Hepsi" comes first: no order chosen, so there is no way to turn it. */
export function SortPicker({ fields, value, note, onChange }: SortPickerProps): React.JSX.Element {
  const t = useT()

  return (
    <fieldset>
      <legend className="mb-2.5 text-[13px] font-semibold text-tx2">{t('filter.sort')}</legend>
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap gap-2">
          <button type="button" aria-pressed={value === null} onClick={() => onChange(null)} className="chip">
            {t('sort.none')}
          </button>
          {fields.map((field) => (
            <button
              key={field}
              type="button"
              aria-pressed={field === value?.field}
              onClick={() => {
                if (field !== value?.field) onChange({ field, direction: FIRST_DIRECTION[field] })
              }}
              className="chip"
            >
              {t(FIELD_KEYS[field])}
            </button>
          ))}
        </div>
        {value ? (
          <Segmented
            label={t('sort.direction')}
            options={directionsOf(value.field).map((direction) => ({ value: direction, text: t(DIRECTION_KEYS[value.field][direction]) }))}
            value={value.direction}
            onSelect={(direction) => onChange({ field: value.field, direction })}
          />
        ) : null}
        {note ? <p className="text-[12.5px] leading-snug text-tx3 tabular-nums">{note}</p> : null}
      </div>
    </fieldset>
  )
}
