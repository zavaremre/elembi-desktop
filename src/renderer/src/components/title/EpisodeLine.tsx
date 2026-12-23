import { useT } from '@/i18n'
import { Art } from '../Art'
import { CheckGlyph } from './CheckGlyph'
import { lineText, type EpisodeLineView } from '@/lib/episodeLine'

interface EpisodeLineProps {
  episode: EpisodeLineView
  /** Whether the number has a column of its own. */
  hasNumber: boolean
  /** Whether the season's rows have a picture each; this one's may be missing all the same. */
  hasStill: boolean
  /** Where the viewer is in the series. */
  isCurrent: boolean
}

/** An episode in the series' panel: its number, its picture, its name, and that it was seen, what is left of it or how long it is. */
export function EpisodeLine({ episode, hasNumber, hasStill, isCurrent }: EpisodeLineProps): React.JSX.Element {
  const t = useT()
  const { number, plot, still, share, timeLeft, length, isWatched, onPlay } = episode
  const name = lineText(episode, hasNumber, t('season.episode', { n: number }))
  const className = [
    'title-episode',
    hasNumber ? '' : 'is-unnumbered',
    hasStill ? 'has-still' : '',
    isCurrent ? 'is-current' : '',
    isWatched ? 'is-seen' : ''
  ]
    .filter(Boolean)
    .join(' ')
  const seenShare = <i className="block h-full rounded-full bg-white" style={{ width: `${Math.round(share * 100)}%` }} />
  const tip = plot ? `${name}\n\n${plot}` : name
  const content = (
    <>
      {hasNumber ? <span className="title-episode-number">{number}</span> : null}
      {hasStill ? (
        <Art src={still} alt="" shape="still" flat className="title-episode-still">
          {timeLeft ? (
            <span aria-hidden="true" className="title-episode-share">
              {seenShare}
            </span>
          ) : null}
        </Art>
      ) : null}
      <span className="title-episode-name">
        <span className={hasStill ? 'line-clamp-2' : 'block truncate'}>{name}</span>
        {isCurrent && timeLeft && !hasStill ? (
          <span aria-hidden="true" className="mt-[calc(var(--u)*10.67)] block h-[3px] w-[calc(var(--u)*200)] max-w-full overflow-hidden rounded-full bg-white/22">
            {seenShare}
          </span>
        ) : null}
      </span>
      <span className="title-episode-side">
        {isWatched ? <CheckGlyph label={t('episode.watched')} className="size-4 text-tx2" /> : (timeLeft ?? length)}
      </span>
    </>
  )
  if (!onPlay) {
    return (
      <div title={tip} className={className}>
        {content}
      </div>
    )
  }
  return (
    <button type="button" onClick={onPlay} aria-current={isCurrent ? 'true' : undefined} title={tip} className={className}>
      {content}
    </button>
  )
}
