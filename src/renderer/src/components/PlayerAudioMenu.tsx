import { useState } from 'react'
import { subtitleTrackLabel } from '@/lib/fmt'
import { useT } from '@/i18n'
import type { PlayerEngine } from '@/hooks/usePlayerEngine'
import type { AudioDelay } from '@/hooks/useAudioDelay'
import type { SubtitleStyleState } from '@/hooks/useSubtitleStyle'
import type { SubtitleState } from '@/hooks/useSubtitles'
import { PlayerIcon } from './PlayerIcon'
import { PlayerMenu } from './PlayerMenu'
import { PlayerMenuOption } from './PlayerMenuOption'
import { PlayerStepper } from './PlayerStepper'
import { PlayerSubtitleLook } from './PlayerSubtitleLook'

interface PlayerAudioMenuProps {
  engine: PlayerEngine
  subs: SubtitleState
  audioDelay: AudioDelay
  subtitleStyle: SubtitleStyleState
}

const AUDIO_STEP_MS = 50
const SUBTITLE_STEP_S = 0.25

type Page = 'tracks' | 'look'

/** Audio and subtitle picking, one click from the control bar. */
export function PlayerAudioMenu({ engine, subs, audioDelay, subtitleStyle }: PlayerAudioMenuProps): React.JSX.Element {
  const t = useT()
  const [page, setPage] = useState<Page>('tracks')
  /** Coming back from the look, the keyboard stands on the row that led there. */
  const [hasLooked, setHasLooked] = useState(false)

  /*
   * Subtitles in the file come first: they travel inside the stream, so the player times them against the picture
   * itself. The one chosen comes back as a track of the stream too, so the stream's own list would only repeat it.
   */
  const inFile = engine.embedded.map((track) => {
    const label = subtitleTrackLabel(track)
    return {
      id: track.order,
      label: label.key ? t(label.key) : label.fallback || t('track.subtitleLabel'),
      isChosen: engine.embeddedTrack === track.order,
      choose: () => engine.setEmbeddedTrack(track.order)
    }
  })
  const inStream = engine.subtitleTracks.map((track) => ({
    id: track.id,
    label: track.label,
    isChosen: engine.subtitleTrack === track.id,
    choose: () => engine.setSubtitleTrack(track.id)
  }))
  const tracks = inFile.length > 0 ? inFile : inStream
  const chosen = tracks.find((track) => track.isChosen)

  /** A loaded file is shown in place of any track, so choosing a track lets the file go. */
  const pickTrack = (track: (typeof tracks)[number]): void => {
    subs.clear()
    if (!track.isChosen) track.choose()
  }

  const turnOff = (): void => {
    subs.clear()
    if (!chosen) return
    if (inFile.length > 0) engine.setEmbeddedTrack(null)
    else engine.setSubtitleTrack(-1)
  }

  if (page === 'look') {
    return (
      <PlayerMenu label={t('audio.subtitleStyle')}>
        <PlayerSubtitleLook look={subtitleStyle} onBack={() => setPage('tracks')} />
      </PlayerMenu>
    )
  }

  return (
    <PlayerMenu label={t('player.audioSubs')} isWide>
      <div className="player-menu-columns">
        <div role="radiogroup" aria-labelledby="player-audio" className="min-w-0">
          <h3 id="player-audio" className="player-menu-head">
            {t('audio.title')}
          </h3>
          {engine.audioTracks.length > 1 ? (
            engine.audioTracks.map((track) => (
              <PlayerMenuOption
                key={track.id}
                label={track.label}
                isChosen={engine.audioTrack === track.id}
                onClick={() => engine.setAudioTrack(track.id)}
              />
            ))
          ) : (
            <p className="player-menu-note">{engine.mode === 'hls' ? t('audio.singleStream') : t('audio.single')}</p>
          )}
        </div>

        <div className="min-w-0">
          <div role="radiogroup" aria-labelledby="player-subtitles">
            <h3 id="player-subtitles" className="player-menu-head">
              {t('audio.subtitle')}
            </h3>
            <PlayerMenuOption label={t('audio.off')} isChosen={!subs.active && !chosen} onClick={turnOff} />
            {tracks.map((track) => (
              <PlayerMenuOption key={track.id} label={track.label} isChosen={!subs.active && track.isChosen} onClick={() => pickTrack(track)} />
            ))}
            {subs.active && <PlayerMenuOption label={subs.active} isChosen onClick={() => undefined} />}
          </div>
          <button type="button" className="player-option" disabled={subs.busy} onClick={subs.loadLocal}>
            <PlayerIcon name="upload" className="size-4 flex-none" />
            {subs.busy ? t('audio.working') : t('audio.subtitleLoad')}
          </button>
          {inFile.length > 1 && <p className="player-menu-note">{t('audio.switchNote')}</p>}
          {subs.error && (
            <p role="alert" className="player-menu-note text-tx!">
              {subs.error}
            </p>
          )}
        </div>
      </div>

      <div className="player-menu-section">
        {audioDelay.available && (
          <PlayerStepper
            label={t('player.audioDelay')}
            value={t('player.milliseconds', { n: audioDelay.ms })}
            hint={t('audio.delayNote')}
            canLess={audioDelay.ms > 0}
            onLess={() => audioDelay.nudge(-AUDIO_STEP_MS)}
            onMore={() => audioDelay.nudge(AUDIO_STEP_MS)}
            onReset={audioDelay.ms > 0 ? audioDelay.reset : undefined}
          />
        )}
        {subs.active && (
          <PlayerStepper
            label={t('player.subtitleTiming')}
            value={t('player.seconds', { n: subs.delay.toFixed(2) })}
            hint={subs.remembered ? t('audio.syncRemembered') : undefined}
            onLess={() => subs.nudgeDelay(-SUBTITLE_STEP_S)}
            onMore={() => subs.nudgeDelay(SUBTITLE_STEP_S)}
            large={{ less: '−1', more: '+1', onLess: () => subs.nudgeDelay(-1), onMore: () => subs.nudgeDelay(1) }}
            onReset={subs.delay !== 0 ? subs.resetSync : undefined}
          />
        )}
        <button
          type="button"
          autoFocus={hasLooked}
          className="player-option min-h-11! justify-between"
          onClick={() => {
            setHasLooked(true)
            setPage('look')
          }}
        >
          {t('audio.subtitleStyle')}
          <PlayerIcon name="right" className="size-4 flex-none" />
        </button>
      </div>
    </PlayerMenu>
  )
}
