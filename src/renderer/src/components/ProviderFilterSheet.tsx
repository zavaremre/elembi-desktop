import { useState } from 'react'
import { SideSheet } from './SideSheet'
import type { Facet, ProviderSort } from '@/hooks/useProviderFilter'
import { useT, type Key } from '@/i18n'

/** Facets shown before "n more": the busiest ones, without pushing the next list off screen. */
const SHOWN = 8

/**
 * One facet as a list of which one is chosen (or none, "All"), with how many
 * entries each has. The chosen one stays in view when it sorts below the fold.
 */
function FacetList({
  label,
  facets,
  value,
  moreKey,
  onSelect
}: {
  label: string
  facets: Facet[]
  value: string
  moreKey: 'filter.moreCountries' | 'filter.moreCategories'
  onSelect: (value: string) => void
}): React.JSX.Element {
  const t = useT()
  const [all, setAll] = useState(false)
  const shown = all ? facets : facets.filter((facet, i) => i < SHOWN || facet.value === value)
  const hidden = facets.length - shown.length
  const options: { value: string; count: number | null; text: string }[] = [
    { value: '', count: null, text: t('filter.all') },
    ...shown.map((facet) => ({ ...facet, text: facet.value }))
  ]

  return (
    <fieldset>
      <legend className="mb-2.5 text-[13px] font-semibold text-tx2">{label}</legend>
      <div className="-mt-1 flex flex-col">
        {options.map((option) => {
          const on = option.value === value
          return (
            <label
              key={option.value || 'all'}
              className={`flex min-h-8 cursor-pointer items-center gap-2.5 py-1 text-[14px] ${on ? 'text-tx' : 'text-tx2 hover:text-tx'}`}
            >
              <input type="radio" name={label} checked={on} onChange={() => onSelect(option.value)} className="peer sr-only" />
              <span
                className={`grid h-[18px] w-[18px] flex-none place-items-center rounded-full peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-tx ${
                  on ? 'border-[5px] border-tx' : 'border-[1.5px] border-white/30'
                }`}
                aria-hidden="true"
              />
              <span className="min-w-0 flex-1 leading-snug">{option.text}</span>
              {option.count === null ? null : (
                <span className="text-[12.5px] text-tx2 tabular-nums">{option.count.toLocaleString(t('locale'))}</span>
              )}
            </label>
          )
        })}
        {hidden > 0 || all ? (
          <button
            type="button"
            onClick={() => setAll((open) => !open)}
            aria-expanded={all}
            className="mt-1 self-start text-[13px] font-semibold text-tx underline-offset-4 hover:underline"
          >
            {all ? t('filter.fewerGenres') : t(moreKey, { n: hidden })}
          </button>
        ) : null}
      </div>
    </fieldset>
  )
}

interface ProviderFilterSheetProps {
  open: boolean
  countries: Facet[]
  categories: Facet[]
  country: string
  category: string
  /** The page's orders, shown as chips at the top. */
  sorts: { value: ProviderSort; key: Key }[]
  sort: ProviderSort
  /** How many titles the choices leave, for the close button. */
  total: number
  onSort: (value: ProviderSort) => void
  onCountry: (value: string) => void
  onCategory: (value: string) => void
  onReset: () => void
  onClose: () => void
}

/**
 * The provider pages' order and filters in the TV's side sheet (board "04b · Filtre"): a glass panel from
 * the right edge over a dimmed page, with the sort chips, the provider's countries and categories each
 * with its count, "Göster" and "Sıfırla".
 */
export function ProviderFilterSheet({
  open,
  countries,
  categories,
  country,
  category,
  sorts,
  sort,
  total,
  onSort,
  onCountry,
  onCategory,
  onReset,
  onClose
}: ProviderFilterSheetProps): React.JSX.Element | null {
  const t = useT()
  return (
    <SideSheet
      open={open}
      title={t('filter.sheet')}
      note={t('filter.resultCount', { n: total.toLocaleString(t('locale')) })}
      onClose={onClose}
      footer={
        <>
          <button type="button" onClick={onClose} className="btn-primary flex-1">
            {t('filter.show', { n: total.toLocaleString(t('locale')) })}
          </button>
          <button type="button" onClick={onReset} className="btn-glass">
            {t('filter.reset')}
          </button>
        </>
      }
    >
      <fieldset>
        <legend className="mb-2.5 text-[13px] font-semibold text-tx2">{t('filter.sort')}</legend>
        <div className="flex flex-wrap gap-2">
          {sorts.map((option) => (
            <button key={option.value} type="button" aria-pressed={option.value === sort} onClick={() => onSort(option.value)} className="chip">
              {t(option.key)}
            </button>
          ))}
        </div>
      </fieldset>

      {countries.length > 1 ? (
        <FacetList label={t('filter.country')} facets={countries} value={country} moreKey="filter.moreCountries" onSelect={onCountry} />
      ) : null}
      {categories.length > 0 ? (
        <FacetList label={t('browse.category')} facets={categories} value={category} moreKey="filter.moreCategories" onSelect={onCategory} />
      ) : null}
    </SideSheet>
  )
}
