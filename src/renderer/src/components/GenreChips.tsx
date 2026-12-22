import { Chip } from './Chip'
import { ChipScroller } from './ChipScroller'
import { useT, type Key } from '@/i18n'
import { ADULT, type Category, type Facet } from '@/lib/browseFilter'

interface GenreChipsProps {
  genres: Facet<number>[]
  /** How many titles there are with no genre chosen, those TMDB does not know among them. */
  allCount: number
  /** The adult titles' own chip, last, only where the panel has some. */
  adultCount: number
  value: Category | null
  /** "{n} films" or "{n} series", for a screen reader. */
  countKey: Extract<Key, 'browse.countMovies' | 'browse.countSeries' | 'common.count.items'>
  onSelect: (value: Category | null) => void
}

/** The page's genres in one sideways row with how many titles each has. Pressing the chosen one shows everything again. */
export function GenreChips({ genres, allCount, adultCount, value, countKey, onSelect }: GenreChipsProps): React.JSX.Element {
  const t = useT()
  const hasAdult = adultCount > 0 || value === ADULT
  const chips: { value: Category | null; label: string; count: number }[] = [
    { value: null, label: t('browse.all'), count: allCount },
    ...genres,
    ...(hasAdult ? [{ value: ADULT, label: t('adult.category'), count: adultCount } as const] : [])
  ]

  return (
    <ChipScroller label={t('filter.genres')} reveal={value ?? undefined}>
      {chips.map((chip) => {
        const count = chip.count.toLocaleString(t('locale'))
        return (
          <Chip
            key={chip.value ?? 'all'}
            label={chip.label}
            count={count}
            spoken={`${chip.label}, ${t(countKey, { n: count })}`}
            pressed={chip.value === value}
            onPress={() => onSelect(chip.value === value ? null : chip.value)}
          />
        )
      })}
    </ChipScroller>
  )
}
