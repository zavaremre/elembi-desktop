import { useT } from '@/i18n'
import { ActionPulses } from './ActionPulses'
import { BackdropCard } from './BackdropCard'
import { ContinuePending } from './ContinuePending'
import { EpisodePanel } from './EpisodePanel'
import { SeriesLayout } from './SeriesLayout'
import { TitleCardsPending } from './TitleCardsPending'

/** A series' page before anything of it is known, in the shape it will have. */
export function SeriesSkeleton({ onBack }: { onBack: (() => void) | null }): React.JSX.Element {
  const t = useT()
  return (
    <SeriesLayout
      stage={<BackdropCard layout="series" head={null} onBack={onBack} actions={<ActionPulses count={4} />} />}
      panel={
        <EpisodePanel seasons={[]} active={0} onSeason={() => undefined} episodes={[]} isLoading empty={t('season.noList')} footer={<ContinuePending />} />
      }
    >
      <TitleCardsPending kind="tv" hasRails />
    </SeriesLayout>
  )
}
