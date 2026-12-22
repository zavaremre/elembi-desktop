import { Segmented } from './Segmented'
import { useT, type Key } from '@/i18n'
import { FIRST_DIRECTION, type BrowseSort, type SortDirection, type SortField } from '@/lib/browseFilter'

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
  value: BrowseSort
  /** How far the lookup behind the chosen order has come. */
  note: string | null
  onChange: (value: BrowseSort) => void
}

/** What the titles are ordered by, and which way: every order runs both ways, the usual one first. */
export function SortPicker({ fields, value, note, onChange }: SortPickerProps): React.JSX.Element {
  const t = useT()
  const first = FIRST_DIRECTION[value.field]
  const directions: SortDirection[] = [first, first === 'asc' ? 'desc' : 'asc']

  return (
    <fieldset>
      <legend className="mb-2.5 text-[13px] font-semibold text-tx2">{t('filter.sort')}</legend>
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap gap-2">
          {fields.map((field) => (
            <button
              key={field}
              type="button"
              aria-pressed={field === value.field}
              onClick={() => {
                if (field !== value.field) onChange({ field, direction: FIRST_DIRECTION[field] })
              }}
              className="chip"
            >
              {t(FIELD_KEYS[field])}
            </button>
          ))}
        </div>
        <Segmented
          label={t('sort.direction')}
          options={directions.map((direction) => ({ value: direction, text: t(DIRECTION_KEYS[value.field][direction]) }))}
          value={value.direction}
          onSelect={(direction) => onChange({ field: value.field, direction })}
        />
        {note ? <p className="text-[12.5px] leading-snug text-tx3 tabular-nums">{note}</p> : null}
      </div>
    </fieldset>
  )
}
