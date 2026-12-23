import { useT } from '@/i18n'
import { SeeAllLink } from '../SeeAllLink'
import { CreditsList } from './CreditsList'
import { TitleCard } from './TitleCard'
import type { CreditRow } from '@/lib/titleFacts'

interface CreditsCardProps {
  rows: readonly CreditRow[]
  /** Opens the whole list; null when the card says it all. */
  onSeeAll: (() => void) | null
}

/** "Künye". */
export function CreditsCard({ rows, onSeeAll }: CreditsCardProps): React.JSX.Element {
  const t = useT()
  const title = t('detail.about')
  return (
    <TitleCard title={title} action={onSeeAll ? <SeeAllLink title={title} onClick={onSeeAll} /> : undefined}>
      <CreditsList rows={rows} />
    </TitleCard>
  )
}
