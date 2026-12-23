import { useT } from '@/i18n'
import { ActionPulses } from './ActionPulses'
import { BackdropCard } from './BackdropCard'
import { FilmLayout } from './FilmLayout'
import { PlayPill } from './PlayPill'
import { TitleCardsPending } from './TitleCardsPending'
import { useFilmCopy } from '@/hooks/useFilmCopy'
import { useTitleGroups } from '@/hooks/useTitleGroups'
import type { SideCard } from '@/lib/filmGrid'
import type { Progress, VodItem } from '@shared/types'

interface FilmSkeletonProps {
  /** The provider's copy the page was opened with, when it was: it plays before TMDB has answered. */
  entry: VodItem | null
  progress: readonly Progress[]
  onPlay: (film: VodItem) => void
  onBack: (() => void) | null
}

/** Beside the backdrop there is always a picture, a trailer or a still, and under it the copies or the gallery. */
const USUAL_SIDE: readonly SideCard[] = ['trailer', 'gallery']
const SIDE_WITH_COPIES: readonly SideCard[] = ['trailer', 'versions']

/** A film's page before TMDB has answered: the final grid, with a Play that works when the provider's copy is known. */
export function FilmSkeleton({ entry, progress, onPlay, onBack }: FilmSkeletonProps): React.JSX.Element {
  const t = useT()
  const groups = useTitleGroups()
  const versions = entry ? groups.copies(entry) : []
  const { chosen, share } = useFilmCopy(versions, entry, progress)
  return (
    <FilmLayout
      side={versions.length > 1 ? SIDE_WITH_COPIES : USUAL_SIDE}
      drawSide={() => null}
      stage={
        <BackdropCard
          layout="film"
          head={null}
          onBack={onBack}
          actions={
            <>
              {chosen ? (
                <PlayPill label={t(share === null ? 'title.play' : 'common.resume')} onPlay={() => onPlay(chosen)} />
              ) : (
                <span aria-hidden="true" className="h-[max(38px,calc(var(--u)*60))] w-[calc(var(--u)*138)] rounded-full bg-white/8 motion-safe:animate-pulse" />
              )}
              <ActionPulses count={4} />
            </>
          }
        />
      }
    >
      <TitleCardsPending kind="movie" hasRails />
    </FilmLayout>
  )
}
