import { useState } from 'react'
import { subtitleTrackLabel } from '@/lib/fmt'
import { signedSeconds } from '@/lib/subtitleTiming'
import { useT } from '@/i18n'
import type { PlayerEngine } from '@/hooks/usePlayerEngine'
import type { SubtitleDelay } from '@/hooks/useSubtitleDelay'
import type { SubtitleStyleState } from '@/hooks/useSubtitleStyle'
import type { SubtitleState } from '@/hooks/useSubtitles'
import { PlayerDelay } from './PlayerDelay'
import { PlayerIcon } from './PlayerIcon'
import { PlayerMenu } from './PlayerMenu'
import { PlayerMenuOption } from './PlayerMenuOption'
import { PlayerSubtitleLook } from './PlayerSubtitleLook'
import { PlayerTrackList } from './PlayerTrackList'

interface PlayerSubtitleMenuProps {
  engine: PlayerEngine
  subs: SubtitleState
  /** The delay of what the stream carries; a loaded file is timed by itself and has its own. */
  streamDelay: SubtitleDelay
  look: SubtitleStyleState
  isLookOpen: boolean
  onLookOpen: (isOpen: boolean) => void
}

const STEP_S = 0.25
const LARGE_STEP_S = 1

/** The subtitles' language, a file of the viewer's own, how far the lines are moved, and the way to their look. */
export function PlayerSubtitleMenu({
  engine,
  subs,
  streamDelay,
  look,
  isLookOpen,
  onLookOpen
}: PlayerSubtitleMenuProps): React.JSX.Element {
  const t = useT()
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
  const isOn = subs.active !== null || chosen !== undefined
  const delay = subs.active !== null ? subs.delay : streamDelay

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

  const delayNote = (): string => {
    if (!isOn) return t('audio.subtitleDelayOff')
    return delay.isRemembered ? t('audio.syncRemembered') : t('audio.subtitleDelayNote')
  }

  if (isLookOpen) {
    return (
      <PlayerMenu label={t('audio.subtitleStyle')}>
        <PlayerSubtitleLook look={look} onBack={() => onLookOpen(false)} />
      </PlayerMenu>
    )
  }

  return (
    <PlayerMenu label={t('audio.subtitle')}>
      <PlayerTrackList label={t('audio.subtitle')} note={inFile.length > 0 ? t('audio.switchNote') : undefined}>
        <PlayerMenuOption label={t('audio.off')} isChosen={!isOn} onClick={turnOff} />
        {tracks.map((track) => (
          <PlayerMenuOption
            key={track.id}
            label={track.label}
            isChosen={subs.active === null && track.isChosen}
            onClick={() => pickTrack(track)}
          />
        ))}
        {subs.active !== null && <PlayerMenuOption label={subs.active} isChosen onClick={() => undefined} />}
      </PlayerTrackList>
      <button type="button" className="player-option" disabled={subs.busy} onClick={subs.loadLocal}>
        <PlayerIcon name="upload" className="size-4 flex-none" />
        {subs.busy ? t('audio.working') : t('audio.subtitleLoad')}
      </button>
      {subs.error && (
        <p role="alert" className="player-menu-note text-tx!">
          {subs.error}
        </p>
      )}

      <div className="player-menu-section">
        <PlayerDelay
          label={t('player.subtitleDelay')}
          value={t('player.seconds', { n: signedSeconds(isOn ? delay.seconds : 0, t('locale')) })}
          note={delayNote()}
          isDisabled={!isOn}
          canLess={delay.canLess}
          canMore={delay.canMore}
          onLess={() => delay.nudge(-STEP_S)}
          onMore={() => delay.nudge(STEP_S)}
          large={{
            less: signedSeconds(-LARGE_STEP_S, t('locale')),
            more: signedSeconds(LARGE_STEP_S, t('locale')),
            onLess: () => delay.nudge(-LARGE_STEP_S),
            onMore: () => delay.nudge(LARGE_STEP_S)
          }}
          onReset={delay.seconds !== 0 ? delay.reset : undefined}
        />
      </div>

      <div className="player-menu-section">
        <button
          type="button"
          autoFocus={hasLooked}
          className="player-option justify-between"
          onClick={() => {
            setHasLooked(true)
            onLookOpen(true)
          }}
        >
          {t('audio.subtitleStyle')}
          <PlayerIcon name="right" className="size-4 flex-none" />
        </button>
      </div>
    </PlayerMenu>
  )
}
