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
import { PlayerEpisodePanel } from './PlayerEpisodePanel'
import { PlayerLoading } from './PlayerLoading'
import { PlayerSeekBar } from './PlayerSeekBar'
import { SubtitleOverlay } from './SubtitleOverlay'
import { PlayerSettingsMenu } from './PlayerSettingsMenu'
import { useCast } from '@/hooks/useCast'
import { useMiniWindow } from '@/hooks/useMiniWindow'
import { usePreviewCount } from '@/hooks/usePreviewCount'
import { usePreviewDock, type PreviewDock } from '@/hooks/usePreviewDock'
import { usePreviewSound } from '@/hooks/usePreviewSound'
import { usePlayerControls } from '@/hooks/usePlayerControls'
import { useAudioDelay } from '@/hooks/useAudioDelay'
import { usePlayerEngine } from '@/hooks/usePlayerEngine'
import { useSubtitleStyle } from '@/hooks/useSubtitleStyle'
import { useSubtitles } from '@/hooks/useSubtitles'
import { syncKeyFor } from '@/lib/subtitleTiming'
import { tc } from '@/lib/fmt'
import type { EpisodeTarget } from '@/lib/episodes'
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

/** One open menu at a time, so clicking the same control closes it again. */
type OpenMenu = 'episodes' | 'audio' | 'settings' | 'cast' | null

function IconButton({
  label,
  onClick,
  children,
  active
}: {
  label: string
  onClick: () => void
  children: React.ReactNode
  active?: boolean
}): React.JSX.Element {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className={`grid h-9 w-9 place-items-center rounded-[10px] hover:bg-white/14 ${active ? 'text-acc' : 'text-tx'}`}
    >
      {children}
    </button>
  )
}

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
  const [menu, setMenu] = useState<OpenMenu>(null)
  /**
   * Once Web Audio taps an element its audio is routed for good, and a direct
   * provider URL has no CORS headers, so after a tap every source must come
   * through the local pipe or playback would be silent.
   */
  const [tapped, setTapped] = useState(false)
  const [waiting, setWaiting] = useState(true)
  const [showStats, setShowStats] = useState(false)
  const [nextPrompt, setNextPrompt] = useState(false)
  const toggleMenu = (next: Exclude<OpenMenu, null>): void =>
    setMenu((current) => (current === next ? null : next))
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

  const engine = usePlayerEngine(videoRef, target.url, tapped, resumeAt, line, cast.active)
  /* A tapped element stays tapped, so later titles must keep using the pipe. */
  const audioDelay = useAudioDelay(videoRef, engine.mode === 'remux' || engine.mode === 'hls', () => setTapped(true))
  const syncKey = syncKeyFor(target.kind, target.id, target.title)
  /* A film's or series' name as everywhere else (displayTitle); a channel's is shown as the panel writes it. */
  const shownTitle = target.kind === 'live' ? target.title : titleWithoutYear(target.title)
  const subs = useSubtitles(
    videoRef,
    { imdbId: target.imdbId, query: target.title, season: target.season, episode: target.episode, syncKey },
    engine.timeline?.offset ?? 0
  )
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

  /* player-classic keeps the player's own palette: the TV redesign left the player as it was. */
  const chrome = full
    ? 'player-classic win-clip fixed inset-0 z-80 bg-black'
    : isPreview
      ? 'preview-frame fixed z-10'
      : `player-classic group/mini fixed z-80 overflow-hidden rounded-[20px] border border-white/15 bg-ink2/70 shadow-[0_26px_60px_-20px_rgba(0,0,0,.9)] backdrop-blur-[22px] backdrop-saturate-150 ${
        mini.dragging ? 'cursor-grabbing select-none' : 'cursor-grab'
      }`

  return (
    <div
      ref={containerRef}
      className={chrome}
      style={isPreview ? docked : isMini ? mini.style : undefined}
      onPointerDown={isMini ? mini.onDragStart : undefined}
      onPointerMove={full ? controls.wake : undefined}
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
        onSeeking={() => setWaiting(true)}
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
            <span className="mono text-12 tracking-[0.08em] text-acc uppercase">{cast.status.device ?? t('cast.mini')}</span>
          </div>
        )
      ) : null}

      {/* One source at a time: a loaded file wins, else what the stream carries. */}
      <SubtitleOverlay
        lines={subs.active ? subs.cues : engine.embeddedCues}
        style={subtitleStyle.style}
        raised={full && controls.controlsVisible}
      />

      {full && !cast.active && (engine.preparing || waiting) && !engine.error ? (
        <PlayerLoading preparing={engine.preparing} />
      ) : null}
      {isPreview && !cast.active && (waiting || !hasPicture) && !engine.error ? <PreviewSpinner /> : null}

      {/* The preview has its channel and "live" written under it. */}
      {isLive && !isPreview ? (
        <span
          className={`mono absolute top-3 left-3 z-10 flex items-center gap-1.5 rounded-[6px] bg-live px-2 py-1 text-12 font-semibold tracking-[0.08em] text-white transition-opacity ${
            full && !controls.controlsVisible ? 'opacity-0' : 'opacity-100'
          }`}
        >
          <i className="pulse" />
          {t('badge.live')}
        </span>
      ) : null}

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

      {full && showStats ? (
        <div className="mono absolute top-14 left-3 z-10 rounded-[10px] border border-line bg-ink/75 px-3 py-2 text-12 text-tx2 backdrop-blur-sm">
          <div>{t('player.statsQuality', { level: engine.stats.level })}</div>
          {/* Only HLS declares one; a remuxed or direct file has no bitrate to show, rather than "0 kbps". */}
          {engine.stats.bitrate > 0 ? <div>{t('player.bitrate', { n: Math.round(engine.stats.bitrate / 1000) })}</div> : null}
          <div>{t('player.buffer', { n: engine.stats.buffer.toFixed(1) })}</div>
          <div>{t('player.dropped', { n: engine.stats.dropped })}</div>
        </div>
      ) : null}

      {full && !controls.fullscreen ? (
        /* The overlay covers the header, and with it the band macOS leaves the
           page to drag the window by. Handed back here, above the video but
           below the controls. Inert on the platforms that have a real frame. */
        <div className="drag absolute inset-x-0 top-0 z-10 h-[52px]" aria-hidden="true" />
      ) : null}

      {full ? (
        <>
          <div
            /* nodrag: the macOS drag strip above swallows clicks landing in its
               rectangle, and these buttons sit inside it. */
            className={`nodrag absolute top-6 right-6 z-20 flex items-center gap-2 transition-opacity duration-300 ${
              controls.controlsVisible ? 'opacity-100' : 'pointer-events-none opacity-0'
            }`}
          >
            <button
              type="button"
              onClick={() => onMode('mini')}
              aria-label={t('player.mini')}
              title={t('player.mini')}
              className="grid h-10 w-10 place-items-center rounded-full border border-white/18 bg-ink/55 text-tx backdrop-blur-[14px] hover:border-acc/50 hover:bg-ink/80"
            >
              {/* Same picture-in-picture glyph as the control bar, so the two agree. */}
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                <rect x="2" y="4" width="20" height="16" rx="2.5" />
                <rect x="12" y="11" width="8" height="6" rx="1.5" />
              </svg>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label={t('player.close')}
              title={t('player.close')}
              className="grid h-10 w-10 place-items-center rounded-full border border-white/18 bg-ink/55 text-tx backdrop-blur-[14px] hover:border-live/60 hover:bg-live/25"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>
          </div>

          {!controls.playing && !cast.active ? (
            <button
              type="button"
              onClick={controls.toggle}
              aria-label={t('common.play')}
              className="absolute inset-0 z-10 grid place-items-center"
            >
              <span className="grid h-20 w-20 place-items-center rounded-full border border-white/50 bg-ink/45 backdrop-blur-sm">
                <svg width="30" height="30" viewBox="0 0 24 24" fill="#fff" aria-hidden="true"><path d="M8 5v14l11-7z" /></svg>
              </span>
            </button>
          ) : null}

          {menu ? (
            <button
              type="button"
              aria-label={t('player.closeMenu')}
              onClick={() => setMenu(null)}
              className="absolute inset-0 z-9 cursor-default"
            />
          ) : null}

          <div
            /* Gone while a TV plays: the cast screen has the TV's controls, and these drive the element here. */
            className={`absolute inset-x-0 bottom-0 z-10 bg-[linear-gradient(0deg,rgba(0,0,0,.92),rgba(0,0,0,.55)_58%,transparent)] px-[var(--pad)] pt-16 pb-4 transition-opacity duration-300 ${
              cast.active ? 'hidden' : controls.controlsVisible ? 'opacity-100' : 'pointer-events-none opacity-0'
            }`}
          >
            {!isLive && controls.duration > 0 ? (
              <PlayerSeekBar
                time={controls.time}
                duration={controls.duration}
                buffered={controls.buffered}
                onSeek={controls.seek}
              />
            ) : null}

            <div className="flex items-center gap-1.5">
              <IconButton label={controls.playing ? t('player.pause') : t('common.play')} onClick={controls.toggle}>
                {controls.playing ? (
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 5h4v14H7zM13 5h4v14h-4z" /></svg>
                ) : (
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7z" /></svg>
                )}
              </IconButton>

              {!isLive ? (
                <>
                  <IconButton label={t('player.back10')} onClick={() => controls.nudge(-10)}>
                    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                      <path d="M11 5 6 9l5 4" />
                      <path d="M6 9h7a5 5 0 1 1 0 10H9" />
                    </svg>
                  </IconButton>
                  <IconButton label={t('player.forward10')} onClick={() => controls.nudge(10)}>
                    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                      <path d="m13 5 5 4-5 4" />
                      <path d="M18 9h-7a5 5 0 1 0 0 10h4" />
                    </svg>
                  </IconButton>
                </>
              ) : null}

              <div className="flex items-center gap-1.5">
                <IconButton label={controls.muted ? t('player.unmute') : t('player.mute')} onClick={controls.toggleMute}>
                  {controls.muted || controls.volume === 0 ? (
                    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                      <path d="M11 5 6 9H3v6h3l5 4z" />
                      <path d="m16 9 5 6M21 9l-5 6" />
                    </svg>
                  ) : (
                    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                      <path d="M11 5 6 9H3v6h3l5 4z" />
                      <path d="M16 9a4 4 0 0 1 0 6" />
                    </svg>
                  )}
                </IconButton>
                <label className="w-24">
                  <span className="sr-only">{t('player.volume')}</span>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.02}
                    value={controls.muted ? 0 : controls.volume}
                    onChange={(e) => controls.changeVolume(Number(e.target.value))}
                    className="w-full accent-[var(--color-acc)]"
                  />
                </label>
              </div>

              <span className="mono ml-2 text-12 text-tx2">
                {isLive ? t('player.live') : `${tc(controls.time)} / ${tc(controls.duration)}`}
              </span>

              <div className="mx-3 min-w-0 flex-1">
                <div className="truncate text-14 font-bold">{shownTitle}</div>
                {target.sub ? <div className="mono truncate text-12 text-tx3">{target.sub}</div> : null}
              </div>

              {engine.audioTracks.length > 0 || engine.subtitleTracks.length > 0 ? (
                <span className="mono mr-1 flex shrink-0 items-center gap-1.5 text-12 tracking-[0.06em] text-tx3 uppercase">
                  {engine.audioTracks.length > 0 ? <span>{t('player.tracks', { n: engine.audioTracks.length })}</span> : null}
                  {engine.subtitleTracks.length > 0 ? <span className="text-acc">{t('player.subtitleCount', { n: engine.subtitleTracks.length })}</span> : null}
                </span>
              ) : null}

              {!isLive && controls.speed !== 1 ? (
                <span className="mono rounded-[6px] bg-acc/15 px-1.5 py-0.5 text-12 text-acc">{controls.speed}×</span>
              ) : null}

              <div className="relative">
                <IconButton label={t('player.audioSubs')} onClick={() => toggleMenu('audio')} active={menu === 'audio'}>
                  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                    <path d="M21 15a2 2 0 0 1-2 2H8l-4 3V6a2 2 0 0 1 2-2h13a2 2 0 0 1 2 2z" />
                    <path d="M8 10h8M8 13h5" />
                  </svg>
                </IconButton>
                {menu === 'audio' ? (
                  <PlayerAudioMenu
                    engine={engine}
                    subs={subs}
                    audioDelay={audioDelay}
                    subtitleStyle={subtitleStyle}
                  />
                ) : null}
              </div>

              <div className="relative">
                <IconButton label={t('player.settings')} onClick={() => toggleMenu('settings')} active={menu === 'settings'}>
                  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                    <circle cx="12" cy="12" r="3.2" />
                    <path d="M12 3v2.2M12 18.8V21M4.9 7.1l1.9 1.1M17.2 15.8l1.9 1.1M4.9 16.9l1.9-1.1M17.2 8.2l1.9-1.1M3 12h2.2M18.8 12H21" />
                  </svg>
                </IconButton>
                {menu === 'settings' ? (
                  <PlayerSettingsMenu
                    engine={engine}
                    speed={controls.speed}
                    onSpeed={controls.changeSpeed}
                    isLive={isLive}
                    showStats={showStats}
                    onShowStats={setShowStats}
                  />
                ) : null}
              </div>

              {browser ? (
                <div className="relative">
                  <IconButton label={t('player.episodes')} onClick={() => toggleMenu('episodes')} active={menu === 'episodes'}>
                    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                      <path d="M4 6h10M4 12h10M4 18h10M18 6h2M18 12h2M18 18h2" />
                    </svg>
                  </IconButton>
                  {menu === 'episodes' ? (
                    <PlayerEpisodePanel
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
                      onClose={() => setMenu(null)}
                    />
                  ) : null}
                </div>
              ) : null}

              {next ? (
                <IconButton label={t('player.nextEpisode')} onClick={onNext}>
                  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                    <path d="M6 5l9 7-9 7z" fill="currentColor" stroke="none" />
                    <path d="M18 5v14" />
                  </svg>
                </IconButton>
              ) : null}

              <div className="relative">
                <IconButton label={t('cast.button')} onClick={() => toggleMenu('cast')} active={menu === 'cast'}>
                  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                    <path d="M2 16.1A5 5 0 0 1 5.9 20M2 12.05A9 9 0 0 1 9.95 20M2 8V6a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-6" />
                    <path d="M2 20h.01" />
                  </svg>
                </IconButton>
                {menu === 'cast' ? (
                  <CastMenu
                    cast={cast}
                    onPick={startCast}
                    onStop={() => {
                      setMenu(null)
                      backHere()
                    }}
                  />
                ) : null}
              </div>

              <IconButton label={t('player.pip')} onClick={controls.togglePip}>
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                  <rect x="2" y="4" width="20" height="16" rx="2.5" />
                  <rect x="12" y="11" width="8" height="6" rx="1.5" />
                </svg>
              </IconButton>

              <IconButton label={controls.fullscreen ? t('player.exitFullscreen') : t('player.fullscreen')} onClick={controls.toggleFullscreen}>
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                  {controls.fullscreen ? <path d="M9 4H4v5M15 20h5v-5M20 9V4h-5M4 15v5h5" /> : <path d="M4 9V4h5M20 15v5h-5M15 4h5v5M9 20H4v-5" />}
                </svg>
              </IconButton>

            </div>

            <div className="mono mt-2 flex flex-wrap gap-4 text-12 text-tx3">
              <span>{t('player.key.play')}</span>
              <span>{t('key.seek10')}</span>
              <span>{t('key.seek5')}</span>
              <span>{t('key.volume')}</span>
              <span>{t('key.mute')}</span>
              <span>{t('key.fullscreen')}</span>
              <span>{t('key.mini')}</span>
              <span>{t('key.jump')}</span>
              <span>{t('player.key.minimise')}</span>
            </div>
          </div>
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
        <div className="flex items-center gap-2.5 px-3 py-2.5">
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
          <div className="min-w-0 flex-1">
            <div className="truncate text-12 font-bold">{shownTitle}</div>
            {target.sub ? <div className="mono truncate text-12 text-tx3">{target.sub}</div> : null}
          </div>
          <IconButton label={t('player.expand')} onClick={() => onMode('full')}>
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path d="M4 14h6v6M20 10h-6V4" />
            </svg>
          </IconButton>
          <IconButton label={t('player.close')} onClick={onClose}>
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </IconButton>
        </div>
      )}
    </div>
  )
}
