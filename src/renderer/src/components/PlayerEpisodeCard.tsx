import { useT } from '@/i18n'
import type { PlayerEpisodeView } from '@/lib/playerEpisode'
import { Art } from './Art'
import { CheckGlyph } from './title/CheckGlyph'

interface PlayerEpisodeCardProps {
  view: PlayerEpisodeView
  picture: string | null
  isPlaying: boolean
  onPlay: () => void
}

export function PlayerEpisodeCard({ view, picture, isPlaying, onPlay }: PlayerEpisodeCardProps): React.JSX.Element {
  const t = useT()

  return (
    <button type="button" className="player-card" aria-current={isPlaying ? 'true' : undefined} onClick={onPlay}>
      <span className="player-card-picture">
        <Art src={picture} alt="" shape="fill" flat />
        {view.share > 0 && !view.isWatched && (
          <span className="player-card-line">
            <span style={{ width: `${Math.round(view.share * 100)}%` }} />
          </span>
        )}
      </span>
      <span className="player-card-name">
        {isPlaying && <span className="sr-only">{t('player.nowPlaying')}: </span>}
        {view.heading}
      </span>
      {view.note && (
        <span className="player-card-note">
          {view.isWatched && <CheckGlyph className="mr-1 inline size-3.5" />}
          {view.note}
        </span>
      )}
    </button>
  )
}
