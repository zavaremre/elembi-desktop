import type { CSSProperties } from 'react'
import { useT } from '@/i18n'
import { SeeAllLink } from '../SeeAllLink'
import { TitleCard } from './TitleCard'
import type { WholeLines } from '@/hooks/useWholeLines'

interface PlotCardProps {
  plot: string
  /** Beside the credits it is as high as they are, and a longer plot is cut; alone it is as high as its words. */
  isBeside: boolean
  /** The plot measured in its card. */
  fit: WholeLines
  onReadMore: () => void
}

/** The least of a longer plot that is shown, however few the credits beside it are. */
const LEAST_LINES = 4

/** "Konusu". */
export function PlotCard({ plot, isBeside, fit, onReadMore }: PlotCardProps): React.JSX.Element {
  const t = useT()
  const { ref, lines, needed, isCut } = fit
  const title = t('title.plot')
  return (
    <TitleCard title={title} action={isCut ? <SeeAllLink title={title} label={t('title.readMore')} onClick={onReadMore} /> : undefined}>
      <div
        ref={isBeside ? ref : undefined}
        className={`title-plot mt-[calc(var(--u)*16)] ${isBeside ? 'is-beside' : ''}`}
        style={{ '--plot-lines': Math.min(LEAST_LINES, needed ?? LEAST_LINES) } as CSSProperties}
      >
        <p style={{ WebkitLineClamp: lines ?? undefined }}>{plot}</p>
      </div>
    </TitleCard>
  )
}
