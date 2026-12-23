import { useEffect, useRef, useState } from 'react'
import { useT } from '@/i18n'
import { CastMenu } from './CastMenu'
import { CastScreen } from './CastScreen'
import { PreviewControls } from './live/PreviewControls'
import { PreviewProblem } from './live/PreviewProblem'
import { PreviewSpinner } from './live/PreviewSpinner'
import { NoticeCard } from './NoticeCard'
import { NextEpisodeCard } from './NextEpisodeCard'
import { PlayerAudioMenu } from './PlayerAudioMenu'
import { PlayerButton } from './PlayerButton'
import { PlayerControlBar } from './PlayerControlBar'
import { PlayerEpisodeDrawer } from './PlayerEpisodeDrawer'
import { PlayerIcon } from './PlayerIcon'
import { PlayerLoading } from './PlayerLoading'
import { PlayerSettingsMenu } from './PlayerSettingsMenu'
import { PlayerStats } from './PlayerStats'
import { PlayerSubtitleMenu } from './PlayerSubtitleMenu'
import { PlayerTools, type PlayerMenuName } from './PlayerTools'
import { PlayerTopBar } from './PlayerTopBar'
import { SubtitleOverlay } from './SubtitleOverlay'
import { useCast } from '@/hooks/useCast'
import { useChannelDay } from '@/hooks/useChannelDay'
import { useMiniWindow } from '@/hooks/useMiniWindow'
import { useNow } from '@/hooks/useNow'
import { usePreviewCount } from '@/hooks/usePreviewCount'
import { usePreviewDock, type PreviewDock } from '@/hooks/usePreviewDock'
import { usePreviewSound } from '@/hooks/usePreviewSound'
import { usePlayerControls } from '@/hooks/usePlayerControls'
import { useAudioDelay } from '@/hooks/useAudioDelay'
import { usePlayerEngine } from '@/hooks/usePlayerEngine'
import { useSubtitleDelay } from '@/hooks/useSubtitleDelay'
import { useSubtitleStyle } from '@/hooks/useSubtitleStyle'
import { useSubtitles } from '@/hooks/useSubtitles'
import { syncKeyFor } from '@/lib/subtitleTiming'
import type { EpisodeTarget } from '@/lib/episodes'
import { nowNextAt } from '@/lib/recent'
import { titleWithoutYear } from '@shared/title'
import type { SeasonOption } from '@/hooks/usePlayback'
import type { LineHealth, Progress } from '@shared/types'

export interface PlaybackTarget {
  key: string
  kind: 'live' | 'vod' | 'series'
  id: number
  url: string
  title: string
  sub?: string
  image?: string | null
  resumeAt?: number
  /** Used to look subtitles up; falls back to the title. */
  imdbId?: string | null
  season?: number | null
  episode?: number | null
  /** From an adult entry: the player waits for the over-18 answer, and its progress stays out of mixed rows. */
  adult?: boolean
}

/** Over the whole window, in the small window that floats over the page, or in the Live TV page's own frame. */
export type PlayerMode = 'full' | 'mini' | 'preview'

interface PlayerProps {
  target: PlaybackTarget
  /** The subscription line; while it is held the player explains why instead of asking the panel. */
  line: LineHealth
  /** Opens the password-only setup, offered in place of a retry the panel would refuse. */
  onUpdateDetails: () => void
  mode: PlayerMode
  /** Where the Live TV page shows its preview; null on every other page. */
  dock: React.RefObject<PreviewDock | null>
  /** Set when a season list is queued behind the current episode. */
  next: { title: string; sub?: string; image?: string | null } | null
  /** Season and episode browsing; null for channels and single films. */
  browser: {
    seasons: SeasonOption[]
    season: number | null
    list: EpisodeTarget[]
    loading: boolean
  } | null
  progress: Progress[]
  onSeason: (season: number) => void
  onPickEpisode: (index: number) => void
  onMode: (mode: PlayerMode) => void
  /** Escape in full: back to the small window, or to the frame the channel was opened from. */
  onLeaveFull: () => void
  /** A preview has played long enough to count as watched. */
  onPreviewCounted: (channelId: number) => void
  onClose: () => void
  onNext: () => void
  /** Saved under the title it belongs to, which by the time a closing save runs may no longer be the current one. */
  onProgress: (target: PlaybackTarget, seconds: number, duration: number) => void
}

const SAVE_EVERY_MS = 10_000
const NEXT_COUNTDOWN_S = 8

const GUIDE_TICK_MS = 30_000

/** What stands at the bottom of the picture, for the subtitles to keep clear of: the line and the time over it. */
const BAR_CLEARANCE_PX = 142
/** The episodes lift the line. */
const DRAWER_CLEARANCE_PX = 390
/** With the subtitles' look open the text stands where the look puts it, so that a step shows. */
const LOOK_CLEARANCE_PX = 0

/** As far as the lines of a stream can be moved: they come with the picture, so those further ahead may not be here yet. */
const STREAM_DELAY_LIMIT_S = 10

/**
 * One video element for all three modes, so moving between full screen, the mini
 * player and the Live TV preview never restarts the stream.
 */
export function Player({
  target,
  line,
  onUpdateDetails,
  mode,
  dock,
  next,
  browser,
  progress,
  onMode,
  onLeaveFull,
  onPreviewCounted,
  onClose,
  onNext,
  onSeason,
  onPickEpisode,
  onProgress
}: PlayerProps): React.JSX.Element {
  const videoRef = useRef<HTMLVideoElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const saveTimer = useRef(0)
  const [menu, setMenu] = useState<PlayerMenuName | null>(null)
  /**
   * Once Web Audio taps an element its audio is routed for good, and a direct
   * provider URL has no CORS headers, so after a tap every source must come
   * through the local pipe or playback would be silent.
   */
  const [tapped, setTapped] = useState(false)
  const [waiting, setWaiting] = useState(true)
  const [showStats, setShowStats] = useState(false)
  const [nextPrompt, setNextPrompt] = useState(false)
  /** The subtitle menu's second page; the menu always opens on its first. */
  const [isLookOpen, setIsLookOpen] = useState(false)
  /** One open menu at a time, so clicking the same control closes it again. */
  const toggleMenu = (name: PlayerMenuName): void => {
    setIsLookOpen(false)
    setMenu((current) => (current === name ? null : name))
  }
  const isLive = target.kind === 'live'
  const full = mode === 'full'
  const isPreview = mode === 'preview'
  const isMini = mode === 'mini'
  const t = useT()
  const mini = useMiniWindow(isMini, containerRef)
  const docked = usePreviewDock(isPreview, dock)
  /* The title whose picture has come; until then the preview leaves the page's still picture in view. */
  const [pictureFor, setPictureFor] = useState<string | null>(null)
  const hasPicture = pictureFor === target.key
  const now = useNow(GUIDE_TICK_MS)
  const day = useChannelDay(full && isLive ? target.id : null, now)
  const guide = day ? nowNextAt(day, now) : null
  const onAir = guide?.now ?? null
  const cast = useCast()
  /*
   * The title a TV last played. Once the cast ends its status keeps the TV's place, and the element starts
   * there; read during render, so the first render after the cast already has it.
   */
  const [castFor, setCastFor] = useState<string | null>(null)
  const resumeAt =
    castFor === target.key && !cast.active && !isLive && cast.status.position > 0 ? cast.status.position : target.resumeAt

  useEffect(() => {
    if (!menu) return
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') setMenu(null)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [menu])

  const syncKey = syncKeyFor(target.kind, target.id, target.title)
  /* Kept apart from the loaded file's: what puts a file from elsewhere right would put these wrong. */
  const streamDelay = useSubtitleDelay(`${syncKey}:stream`, STREAM_DELAY_LIMIT_S)
  const engine = usePlayerEngine(videoRef, target.url, tapped, resumeAt, line, cast.active, streamDelay.seconds)
  /* A tapped element stays tapped, so later titles must keep using the pipe. */
  const audioDelay = useAudioDelay(videoRef, engine.mode === 'remux' || engine.mode === 'hls', () => setTapped(true))
  /* A film's or series' name as everywhere else (displayTitle); a channel's is shown as the panel writes it. */
  const shownTitle = target.kind === 'live' ? target.title : titleWithoutYear(target.title)
  const subs = useSubtitles(videoRef, syncKey, engine.timeline?.offset ?? 0)
  const subtitleStyle = useSubtitleStyle()
  const controls = usePlayerControls(videoRef, {
    isLive,
    /* While a TV plays, Space and the arrows must not drive the closed element. */
    enabled: full && !cast.active,
    resumeAt,
    timeline: engine.timeline,
    /* Escape closes an open menu first, so the player must not minimise then. */
    menuOpen: menu !== null,
    onExit: onLeaveFull
  })
  const previewSound = usePreviewSound({ targetKey: target.key, isPreview, isFull: full, setMuted: controls.setMuted })
  usePreviewCount(isPreview && isLive && hasPicture && !engine.error ? target.id : null, onPreviewCounted)

  /*
   * Where the title is, read off the element rather than from the controls'
   * state, which lags one event behind: the first timeupdate of a new title
   * still carried the last one's time and saved it under the new key. Null
   * until this title's metadata has arrived.
   */
  const loadedKey = useRef<string | null>(null)
  /* The last place read, for the save on unmount: React has let go of the video ref by then. */
  const lastPlace = useRef<{ key: string; seconds: number; duration: number } | null>(null)
  const place = (): { seconds: number; duration: number } | null => {
    if (cast.active) {
      if (cast.status.duration <= 0) return null
      lastPlace.current = { key: target.key, seconds: cast.status.position, duration: cast.status.duration }
      return lastPlace.current
    }
    const video = videoRef.current
    if (!video) return lastPlace.current?.key === target.key ? lastPlace.current : null
    if (loadedKey.current !== target.key) return null
    const duration = engine.timeline ? engine.timeline.duration : video.duration
    if (!Number.isFinite(duration) || duration <= 0) return null
    lastPlace.current = { key: target.key, seconds: (engine.timeline?.offset ?? 0) + video.currentTime, duration }
    return lastPlace.current
  }

  const persist = (force = false): void => {
    if (isLive) return
    const now = Date.now()
    if (!force && now - saveTimer.current < SAVE_EVERY_MS) return
    const at = place()
    if (!at) return
    saveTimer.current = now
    onProgress(target, at.seconds, at.duration)
  }

  /* Saved on the way out too, so a jump made in the last ten seconds before a
     close or a switch of title is kept, under the closing title's own key. */
  const saveRef = useRef(onProgress)
  saveRef.current = onProgress
  useEffect(() => {
    const closing = target
    saveTimer.current = Date.now()
    /* A subtitle file loaded for the last title would otherwise play over this one. */
    subs.clear()
    return () => {
      const at = lastPlace.current
      if (closing.kind !== 'live' && at?.key === closing.key) saveRef.current(closing, at.seconds, at.duration)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target.key])

  /* The TV's place is saved as the element's would be. */
  useEffect(() => {
    if (cast.active) persist()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cast.status.position])

  /* Another title chosen while a TV plays the last one: the TV is let go and this one plays here. */
  const castKey = useRef(target.key)
  useEffect(() => {
    if (castKey.current === target.key) return
    castKey.current = target.key
    if (cast.active) void cast.stop()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target.key])

  const startCast = (device: { id: string }): void => {
    setMenu(null)
    persist(true)
    setCastFor(target.key)
    cast.start({
      deviceId: device.id,
      src: target.url,
      live: isLive,
      title: shownTitle,
      sub: target.sub,
      image: target.image ?? null,
      start: isLive ? 0 : (place()?.seconds ?? resumeAt ?? 0),
      /* A repackaged file plays the track the viewer picked; anything else carries its first one. */
      audioOrder: engine.mode === 'remux' ? engine.audioTrack : 0
    })
  }

  const backHere = (): void => {
    void cast.stop()
  }

  const isShown = controls.controlsVisible || menu !== null || !controls.playing
  const clearance =
    menu === 'episodes' ? DRAWER_CLEARANCE_PX : menu === 'subtitles' && isLookOpen ? LOOK_CLEARANCE_PX : BAR_CLEARANCE_PX
  const chrome = full
    ? `player win-clip fixed inset-0 z-80 bg-black ${menu === 'episodes' ? 'has-drawer' : ''} ${isShown ? '' : 'cursor-none'}`
    : isPreview
      ? 'preview-frame fixed z-10'
      : `group/mini fixed z-80 overflow-hidden rounded-[20px] border border-white/15 bg-ink2/70 shadow-[0_26px_60px_-20px_rgba(0,0,0,.9)] backdrop-blur-[22px] backdrop-saturate-150 ${
        mini.dragging ? 'cursor-grabbing select-none' : 'cursor-grab'
      }`

  return (
    <div
      ref={containerRef}
      className={chrome}
      style={isPreview ? docked : isMini ? mini.style : undefined}
      onPointerDown={isMini ? mini.onDragStart : undefined}
      onPointerMove={full ? controls.wake : undefined}
      /* Tab reaches the controls while they are hidden, so they come back for it. */
      onFocusCapture={full ? controls.wake : undefined}
    >
      <video
        ref={videoRef}
        className={
          full
            ? 'h-full w-full bg-black object-contain'
            : isPreview
              ? `h-full w-full bg-black object-contain ${hasPicture ? '' : 'opacity-0'}`
              : 'aspect-video w-full object-cover'
        }
        autoPlay
        playsInline
        onClick={full ? controls.toggle : undefined}
        onDoubleClick={full ? controls.toggleFullscreen : isPreview ? () => onMode('full') : undefined}
        onPlay={controls.bind.onPlay}
        onPause={controls.bind.onPause}
        onProgress={controls.bind.onProgress}
        onWaiting={() => setWaiting(true)}
        onStalled={() => setWaiting(true)}
        onSeeking={() => {
          setWaiting(true)
          /* Whoever jumps back is not done with this episode. */
          setNextPrompt(false)
        }}
        onPlaying={() => {
          setWaiting(false)
          setPictureFor(target.key)
        }}
        onSeeked={() => setWaiting(false)}
        onCanPlay={() => setWaiting(false)}
        onLoadedMetadata={() => {
          loadedKey.current = target.key
          setNextPrompt(false)
          setWaiting(false)
          controls.bind.onLoadedMetadata()
        }}
        onEnded={() => {
          persist(true)
          if (next) setNextPrompt(true)
        }}
        onTimeUpdate={() => {
          controls.bind.onTimeUpdate()
          place()
          persist()
        }}
      />

      {cast.active ? (
        full ? (
          <CastScreen cast={cast} title={shownTitle} sub={target.sub} image={target.image} onBackHere={backHere} />
        ) : (
          <div className="absolute inset-x-0 top-0 grid aspect-video place-items-center bg-ink">
            <span className="text-12 font-semibold">{cast.status.device ?? t('cast.mini')}</span>
          </div>
        )
      ) : null}

      {/* One source at a time: a loaded file wins, else what the stream carries. */}
      <SubtitleOverlay
        lines={subs.active ? subs.cues : engine.embeddedCues}
        style={subtitleStyle.style}
        clearance={full && isShown ? clearance : 0}
      />

      {full && !cast.active && (engine.preparing || waiting) && !engine.error ? (
        <PlayerLoading preparing={engine.preparing} />
      ) : null}
      {isPreview && !cast.active && (waiting || !hasPicture) && !engine.error ? <PreviewSpinner /> : null}

      {/* In full it stands under the title; the preview has it written under the picture. */}
      {isLive && isMini && <span className="live-badge absolute top-3 left-3 z-10">{t('badge.live')}</span>}

      {engine.error && isPreview ? (
        <PreviewProblem
          title={engine.lineFull ? t('lineFull.title') : t('player.failed')}
          message={engine.error}
          action={
            line.state === 'badCredentials' || line.hint === 'credentials'
              ? { label: t('line.update'), onClick: onUpdateDetails }
              : {
                  label: t('common.retry'),
                  onClick: () => {
                    setPictureFor(null)
                    engine.retry()
                  }
                }
          }
        />
      ) : engine.error ? (
        <div role="alert" className="absolute inset-0 z-20 grid place-items-center overflow-y-auto bg-ink/80 p-6">
          <NoticeCard
            layout="stacked"
            icon="alert"
            title={engine.lineFull ? t('lineFull.title') : t('player.failed')}
            message={engine.error}
            actions={
              /* The panel refused because other devices hold the line: the same words and choices as before play. */
              engine.lineFull
                ? [
                    { label: t('lineFull.tryAnyway'), onClick: engine.retry },
                    { label: t('lineFull.ok'), onClick: onClose }
                  ]
                : [
                    line.state === 'badCredentials' || line.hint === 'credentials'
                      ? { label: t('line.update'), onClick: onUpdateDetails }
                      : { label: t('player.retry'), onClick: engine.retry },
                    { label: t('win.close'), onClick: onClose }
                  ]
            }
          />
        </div>
      ) : null}

      {full && nextPrompt && next ? (
        <NextEpisodeCard
          title={titleWithoutYear(next.title)}
          sub={next.sub}
          image={next.image}
          seconds={NEXT_COUNTDOWN_S}
          onPlay={() => {
            setNextPrompt(false)
            onNext()
          }}
          onCancel={() => setNextPrompt(false)}
        />
      ) : null}

      {full && showStats && <PlayerStats engine={engine} />}

      {full && !controls.fullscreen ? (
        /* The overlay covers the header, and with it the band macOS leaves the
           page to drag the window by. Handed back here, above the video but
           below the controls. Inert on the platforms that have a real frame. */
        <div className="drag absolute inset-x-0 top-0 z-10 h-[52px]" aria-hidden="true" />
      ) : null}

      {full ? (
        <>
          {!cast.active && <div className={`player-shade ${isShown ? '' : 'is-away'}`} />}

          <PlayerTopBar
            title={onAir?.title ?? shownTitle}
            sub={isLive ? (onAir ? shownTitle : null) : (target.sub ?? null)}
            isLive={isLive}
            isShown={isShown}
            hasTitle={!cast.active}
            onMinimise={() => onMode('mini')}
            onClose={onClose}
          />

          {!controls.playing && !nextPrompt && !cast.active && !menu && !engine.preparing && !waiting && !engine.error && (
            <button
              type="button"
              onClick={controls.toggle}
              aria-label={t('common.play')}
              className="absolute inset-0 z-10 grid place-items-center"
            >
              <span className="grid size-20 place-items-center rounded-full bg-[rgb(17_19_24/0.6)] backdrop-blur-[40px]">
                <PlayerIcon name="play" className="size-9" />
              </span>
            </button>
          )}

          {menu && (
            <button
              type="button"
              tabIndex={-1}
              aria-label={t('player.closeMenu')}
              onClick={() => setMenu(null)}
              className="absolute inset-0 z-9 cursor-default"
            />
          )}

          {/* Gone while a TV plays: the cast screen has the TV's controls, and these drive the element here. */}
          {!cast.active && (
            <PlayerControlBar controls={controls} isLive={isLive} isShown={isShown} guide={guide}>
              <PlayerTools
                open={menu}
                onToggle={toggleMenu}
                speed={!isLive && controls.speed !== 1 ? controls.speed : null}
                onNext={next ? onNext : undefined}
                isFullscreen={controls.fullscreen}
                onPip={controls.togglePip}
                onFullscreen={controls.toggleFullscreen}
                menus={{
                  audio: <PlayerAudioMenu engine={engine} delay={audioDelay} />,
                  subtitles: (
                    <PlayerSubtitleMenu
                      engine={engine}
                      subs={subs}
                      streamDelay={streamDelay}
                      look={subtitleStyle}
                      isLookOpen={isLookOpen}
                      onLookOpen={setIsLookOpen}
                    />
                  ),
                  episodes: browser && (
                    <PlayerEpisodeDrawer
                      seasons={browser.seasons}
                      season={browser.season}
                      list={browser.list}
                      loading={browser.loading}
                      currentKey={target.key}
                      progress={progress}
                      onSeason={onSeason}
                      onPick={(index) => {
                        setMenu(null)
                        onPickEpisode(index)
                      }}
                    />
                  ),
                  settings: (
                    <PlayerSettingsMenu
                      engine={engine}
                      speed={controls.speed}
                      onSpeed={controls.changeSpeed}
                      isLive={isLive}
                      showStats={showStats}
                      onShowStats={setShowStats}
                    />
                  ),
                  cast: (
                    <CastMenu
                      cast={cast}
                      onPick={startCast}
                      onStop={() => {
                        setMenu(null)
                        backHere()
                      }}
                    />
                  )
                }}
              />
            </PlayerControlBar>
          )}
        </>
      ) : isPreview ? (
        engine.error || cast.active ? null : (
          <PreviewControls
            isMuted={controls.muted}
            onToggleSound={() => {
              previewSound.release()
              controls.toggleMute()
            }}
            onFull={() => onMode('full')}
          />
        )
      ) : (
        <div className="flex items-center gap-1 py-1.5 pr-1.5 pl-4">
          {/*
            * Top-left, because the panel opens in the bottom-right corner and a
            * grip in the opposite corner would sit against the screen edge with
            * no room to pull. Resizing holds the bottom-right corner still.
            */}
          <span
            data-nodrag
            onPointerDown={mini.onResizeStart}
            role="separator"
            aria-label={t('player.miniResize')}
            className="absolute top-0 left-0 z-10 grid h-6 w-6 cursor-nwse-resize place-items-center text-tx3 opacity-0 transition-opacity hover:text-tx group-hover/mini:opacity-100"
          >
            <svg width="11" height="11" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
              <path d="M10.5 1.5h-9v9" strokeLinecap="round" />
              <path d="M7 1.5h-5.5V7" strokeLinecap="round" opacity=".5" />
            </svg>
          </span>
          <div className="mr-2 min-w-0 flex-1">
            <div className="truncate text-14 font-semibold">{shownTitle}</div>
            {target.sub ? <div className="truncate text-12 text-tx2">{target.sub}</div> : null}
          </div>
          <PlayerButton label={t('player.expand')} icon="expand" iconClassName="size-5" onClick={() => onMode('full')} />
          <PlayerButton label={t('player.close')} icon="close" iconClassName="size-5" onClick={onClose} />
        </div>
      )}
    </div>
  )
}
