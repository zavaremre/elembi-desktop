import { useState } from 'react'
import type { Facet } from '@/hooks/useProviderFilter'
import { useT } from '@/i18n'

interface ProviderFilterSidebarProps {
  countries: Facet[]
  categories: Facet[]
  country: string
  category: string
  onCountry: (value: string) => void
  onCategory: (value: string) => void
  onReset: () => void
}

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
            className="mt-1 self-start text-[13px] font-semibold text-acc hover:underline"
          >
            {all ? t('filter.fewerGenres') : t(moreKey, { n: hidden })}
          </button>
        ) : null}
      </div>
    </fieldset>
  )
}

/**
 * The provider pages' filters down their left, as Discover's (canvas S02):
 * the provider's countries and categories, each with its count.
 */
export function ProviderFilterSidebar({
  countries,
  categories,
  country,
  category,
  onCountry,
  onCategory,
  onReset
}: ProviderFilterSidebarProps): React.JSX.Element {
  const t = useT()
  return (
    <aside
      aria-label={t('filter.title')}
      className="scroll-y sticky top-[66px] flex max-h-[calc(100dvh-66px)] w-[264px] flex-none flex-col gap-[22px] self-start border-r border-line pt-6 pr-6 pb-10"
    >
      {countries.length > 1 ? (
        <FacetList label={t('filter.country')} facets={countries} value={country} moreKey="filter.moreCountries" onSelect={onCountry} />
      ) : null}
      {categories.length > 0 ? (
        <FacetList
          label={t('browse.category')}
          facets={categories}
          value={category}
          moreKey="filter.moreCategories"
          onSelect={onCategory}
        />
      ) : null}
      <button type="button" onClick={onReset} className="self-start text-[13px] font-semibold text-tx2 hover:text-tx">
        {t('filter.clear')}
      </button>
    </aside>
  )
}
