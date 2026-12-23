import type { ReactNode } from 'react'
import { useT } from '@/i18n'
import { FavoriteButton } from '../FavoriteButton'
import { ShareButton } from '../ShareButton'
import { PlayPill } from './PlayPill'
import { ResumeMeter } from './ResumeMeter'
import { TitleReminderBell, type TitleReminderBellProps } from './TitleReminderBell'
import { WatchedButton } from './WatchedButton'
import type { FilmCopy } from '@/hooks/useFilmCopy'
import type { WatchedMarkState } from '@/hooks/useWatchedMark'
import type { VodItem } from '@shared/types'

interface FilmActionsProps {
  copy: FilmCopy
  onPlay: (film: VodItem) => void
  /** Where Play would stand, for a film the provider does not have. */
  status?: ReactNode
  heart: { isSaved: boolean; onToggle: () => void }
  watched: WatchedMarkState
  /** What a reminder of it says; a film the provider does not have has none. */
  reminder: TitleReminderBellProps | null
  share: string
}

/** The buttons on a film's picture: Play (or where the viewer left off), the heart, "İzledim" and sharing. */
export function FilmActions({ copy, onPlay, status, heart, watched, reminder, share }: FilmActionsProps): React.JSX.Element {
  const t = useT()
  const { chosen } = copy
  return (
    <>
      {chosen ? <PlayPill label={t(copy.share === null ? 'title.play' : 'common.resume')} onPlay={() => onPlay(chosen)} /> : status}
      <FavoriteButton variant="bar" active={heart.isSaved} onToggle={heart.onToggle} />
      {/* The mark is kept on the provider's copy: a film it does not have has nowhere to keep one. */}
      {chosen ? <WatchedButton isWatched={watched.isWatched} onToggle={watched.toggle} /> : null}
      {reminder ? <TitleReminderBell {...reminder} /> : null}
      <ShareButton text={share} />
      {copy.share === null ? null : <ResumeMeter share={copy.share} timeLeft={copy.timeLeft} />}
    </>
  )
}
