import { FacetList } from './FacetList'
import { SideSheet } from './SideSheet'
import { SortPicker } from './SortPicker'
import { YearRangeSlider } from './YearRangeSlider'
import type { ProviderFilter } from '@/hooks/useProviderFilter'
import { useT } from '@/i18n'
import { ADULT, type Category, type SortChoice, type SortField } from '@/lib/browseFilter'
import type { Origin } from '@shared/origin'

interface ProviderFilterSheetProps {
  open: boolean
  filter: ProviderFilter
  sorts: readonly SortField[]
  /** How far the lookups behind the chosen order, the genres and the origins have come; null once there is nothing to say. */
  sortNote: string | null
  genreNote: string | null
  originNote: string | null
  onSort: (value: SortChoice) => void
  /** The adult choice asks the over-18 question first, so the page answers for both. */
  onCategory: (value: Category | null) => void
  onClose: () => void
}

/**
 * The provider pages' order and filters in the TV's side sheet (board "04b · Filtre"): a glass panel from the right
 * edge over a dimmed page, with the order and its direction, the years, domestic or foreign, TMDB's genres and the
 * provider's countries each with its count, "Göster" and "Sıfırla".
 */
export function ProviderFilterSheet({
  open,
  filter,
  sorts,
  sortNote,
  genreNote,
  originNote,
  onSort,
  onCategory,
  onClose
}: ProviderFilterSheetProps): React.JSX.Element {
  const t = useT()
  const total = filter.total.toLocaleString(t('locale'))
  const hasAdult = filter.adultCount > 0 || filter.category === ADULT
  return (
    <SideSheet
      open={open}
      title={t('filter.sheet')}
      note={t('filter.resultCount', { n: total })}
      onClose={onClose}
      footer={
        <>
          <button type="button" onClick={onClose} className="btn-primary flex-1">
            {t('filter.show', { n: total })}
          </button>
          <button type="button" onClick={filter.reset} className="btn-glass">
            {t('filter.reset')}
          </button>
        </>
      }
    >
      <SortPicker fields={sorts} value={filter.sort} note={sortNote} onChange={onSort} />
      {filter.bounds ? <YearRangeSlider bounds={filter.bounds} value={filter.years} onChange={filter.setYears} /> : null}
      {filter.origins ? (
        <FacetList<Origin>
          label={t('filter.origin')}
          note={originNote}
          facets={[
            { value: 'domestic', label: t('filter.origin.domestic'), count: filter.origins.domestic },
            { value: 'foreign', label: t('filter.origin.foreign'), count: filter.origins.foreign }
          ]}
          value={filter.origin}
          onSelect={filter.setOrigin}
        />
      ) : null}
      {filter.genres.length > 0 || hasAdult ? (
        <FacetList<Category>
          label={t('filter.genres')}
          note={genreNote}
          facets={filter.genres}
          last={hasAdult ? { value: ADULT, label: t('adult.category'), count: filter.adultCount } : null}
          value={filter.category}
          moreKey="filter.moreGenres"
          onSelect={onCategory}
        />
      ) : null}
      {filter.countries.length > 1 ? (
        <FacetList
          label={t('filter.country')}
          facets={filter.countries}
          value={filter.country}
          moreKey="filter.moreCountries"
          onSelect={filter.setCountry}
        />
      ) : null}
    </SideSheet>
  )
}
