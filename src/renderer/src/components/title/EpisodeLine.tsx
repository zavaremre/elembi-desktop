import { useT } from '@/i18n'
import { CheckGlyph } from './CheckGlyph'
import { lineText, type EpisodeLineView } from '@/lib/episodeLine'

interface EpisodeLineProps {
  episode: EpisodeLineView
  /** Whether the number has a column of its own. */
  hasNumber: boolean
  /** Where the viewer is in the series. */
  isCurrent: boolean
}

/** An episode in the series' panel: its number, its name, and that it was seen, what is left of it or how long it is. */
export function EpisodeLine({ episode, hasNumber, isCurrent }: EpisodeLineProps): React.JSX.Element {
  const t = useT()
  const { number, plot, share, timeLeft, length, isWatched, onPlay } = episode
  const name = lineText(episode, hasNumber, t('season.episode', { n: number }))
  const className = ['title-episode', hasNumber ? '' : 'is-unnumbered', isCurrent ? 'is-current' : '', isWatched ? 'is-seen' : ''].filter(Boolean).join(' ')
  const tip = plot ? `${name}\n\n${plot}` : name
  const content = (
    <>
      {hasNumber ? <span className="font-medium text-tx3 tabular-nums">{number}</span> : null}
      <span className="min-w-0">
        <span className="block truncate">{name}</span>
        {isCurrent && timeLeft ? (
          <span aria-hidden="true" className="mt-[calc(var(--u)*10.67)] block h-[3px] w-[calc(var(--u)*200)] max-w-full overflow-hidden rounded-full bg-white/22">
            <i className="block h-full rounded-full bg-white" style={{ width: `${Math.round(share * 100)}%` }} />
          </span>
        ) : null}
      </span>
      {isWatched ? (
        <CheckGlyph label={t('episode.watched')} className="size-4 text-tx2" />
      ) : (
        <span className="title-episode-side">{timeLeft ?? length}</span>
      )}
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
