import { useT } from '@/i18n'
import type { PlayerEngine } from '@/hooks/usePlayerEngine'
import type { AudioDelay } from '@/hooks/useAudioDelay'
import { PlayerDelay } from './PlayerDelay'
import { PlayerMenu } from './PlayerMenu'
import { PlayerMenuOption } from './PlayerMenuOption'
import { PlayerTrackList } from './PlayerTrackList'

interface PlayerAudioMenuProps {
  engine: PlayerEngine
  delay: AudioDelay
}

const STEP_MS = 50

/** The language the title is heard in, and how far its sound is held back. */
export function PlayerAudioMenu({ engine, delay }: PlayerAudioMenuProps): React.JSX.Element {
  const t = useT()
  const hasChoice = engine.audioTracks.length > 1
  const single = engine.mode === 'hls' ? t('audio.singleStream') : t('audio.single')
  /* Only a file repackaged here starts again for another track. */
  const switching = engine.mode === 'remux' ? t('audio.switchNote') : undefined

  return (
    <PlayerMenu label={t('player.audioLanguage')}>
      <PlayerTrackList label={t('player.audioLanguage')} note={hasChoice ? switching : single}>
        {engine.audioTracks.map((track) => {
          const isChosen = !hasChoice || engine.audioTrack === track.id
          return (
            <PlayerMenuOption
              key={track.id}
              label={track.label}
              isChosen={isChosen}
              /* Asking for the track that plays would start the stream again for nothing. */
              onClick={() => {
                if (!isChosen) engine.setAudioTrack(track.id)
              }}
            />
          )
        })}
      </PlayerTrackList>

      {delay.available && (
        <div className="player-menu-section">
          <PlayerDelay
            label={t('player.audioDelay')}
            value={t('player.milliseconds', { n: delay.ms })}
            note={t('audio.delayNote')}
            canLess={delay.ms > 0}
            onLess={() => delay.nudge(-STEP_MS)}
            onMore={() => delay.nudge(STEP_MS)}
            onReset={delay.ms > 0 ? delay.reset : undefined}
          />
        </div>
      )}
    </PlayerMenu>
  )
}
