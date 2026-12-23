import { useT } from '@/i18n'
import { TitleCard } from './TitleCard'

export function PlotCard({ plot, className }: { plot: string; className?: string }): React.JSX.Element {
  const t = useT()
  return (
    <TitleCard title={t('title.plot')} className={className}>
      <p className="title-plot mt-[calc(var(--u)*16)]">{plot}</p>
    </TitleCard>
  )
}
