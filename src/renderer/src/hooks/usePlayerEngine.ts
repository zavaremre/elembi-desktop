import { useCallback, useEffect, useRef, useState } from 'react'
import { isCancelledError } from '@shared/cancelled'
import { LOCAL_CLOCK_START_S } from '@shared/localClock'
import { useLang, useT } from '@/i18n'
import { audioTrackLabel } from '@/lib/audioTrack'
import Hls from 'hls.js'
import { LOCAL_TRACK_ID } from './useSubtitles'
import { lineFailure } from '@/lib/lineFailure'
import type { AudioTrackInfo, LineHealth, SubtitleTrackInfo } from '@shared/types'

/**
 * Network failures a live stream is retried through before giving up. A
 * refusal (4xx) is never retried: the same request is refused again, and each
 * one counts against the line at the panel.
 */
const MAX_STREAM_RETRIES = 2

export interface QualityLevel {
  index: number
  height: number
  bitrate: number
}

export interface TrackOption {
  id: number
  label: string
}

export interface EngineStats {
  level: string
  bitrate: number
  dropped: number
  buffer: number
}

/**
 * A remux pipe is not seekable, so position is tracked here and a new pipe is
 * started at the requested place. The offset is where its picture really begins.
 */
export interface Timeline {
  offset: number
  duration: number
  seek: (seconds: number) => void
}

export type PlaybackMode = 'hls' | 'native' | 'remux'

export interface PlayerEngine {
  mode: PlaybackMode
  adaptive: boolean
  levels: QualityLevel[]
  currentLevel: number
  setLevel: (index: number) => void
  audioTracks: TrackOption[]
  audioTrack: number
  setAudioTrack: (id: number) => void
  subtitleTracks: TrackOption[]
  subtitleTrack: number
  setSubtitleTrack: (id: number) => void
  stats: EngineStats
  /** True while a local session is being started, before any frame can arrive. */
  preparing: boolean
  error: string | null
  timeline: Timeline | null
  /**
   * Subtitle tracks found inside the file. One at a time rides inside the stream,
   * so its timing comes from the same clock as the picture and needs no fixing.
   */
  embedded: SubtitleTrackInfo[]
  /** Which of them the running session carries, if any. */
  embeddedTrack: number | null
  setEmbeddedTrack: (order: number | null) => void
  /** Text of the cues showing right now, parsed by the player from the stream. */
  embeddedCues: string[]
  /** Language of the audio track playing, so subtitles can default sensibly. */
  audioLanguage: string | null
  retry: () => void
  /** Set when the stream failed and the account answer says other devices hold every connection. */
  lineFull: LineFull | null
}

export interface LineFull {
  others: number
  max: number
}

/**
 * After a stream failed: whether the account answer the main process keeps (the follow-up check's, when it
 * ran) says the line is taken. An IPC read, never a panel request.
 */
async function fullLine(): Promise<LineFull | null> {
  const usage = await window.elembi.iptv.lineUsage('afterFailure').catch(() => null)
  if (usage?.verdict !== 'full' || usage.others === null || usage.max === null) return null
  return { others: usage.others, max: usage.max }
}

const STATS_INTERVAL_MS = 1000
/** Past this share of the running time a title counts as watched, as in the main process's progress list. */
const FINISHED_RATIO = 0.96

/** Owns playback: hls.js for streams, a local remux for files Chromium cannot handle alone. */
export function usePlayerEngine(
  videoRef: React.RefObject<HTMLVideoElement | null>,
  url: string,
  /** Set once Web Audio has tapped the element; a direct URL would then be silent. */
  forceRemux = false,
  /** Where a remuxed file starts; native and HLS sources are resumed by the controls instead. */
  resumeAt?: number,
  /** The subscription line; a held one (refused password, block) starts nothing. */
  line: LineHealth = { state: 'ok' },
  /** While a TV plays the title the element opens nothing: the subscription allows one connection. */
  suspended = false
): PlayerEngine {
  /* Read when a title starts: a line that changes mid-title does not restart it. */
  const lineRef = useRef(line)
  lineRef.current = line
  const hlsRef = useRef<Hls | null>(null)
  const sourceRef = useRef(url)
  /*
   * Read when a title starts rather than as effect dependencies: a tap by the
   * audio delay flips forceRemux mid-title, and as a dependency it restarted
   * the film from zero with the first audio track. It only has to hold for the
   * next title. resumeAt is the same: it belongs to the title being opened.
   */
  const forceRemuxRef = useRef(forceRemux)
  forceRemuxRef.current = forceRemux
  const resumeRef = useRef(resumeAt)
  resumeRef.current = resumeAt
  /* Each openLocal call takes a number; an older call that fails after a newer one started says nothing. */
  const openCall = useRef(0)
  const [mode, setMode] = useState<PlaybackMode>('native')
  const [levels, setLevels] = useState<QualityLevel[]>([])
  const [currentLevel, setCurrentLevel] = useState(-1)
  const [audioTracks, setAudioTracks] = useState<TrackOption[]>([])
  const [audioTrack, setAudioTrackState] = useState(0)
  const [subtitleTracks, setSubtitleTracks] = useState<TrackOption[]>([])
  const [subtitleTrack, setSubtitleTrackState] = useState(-1)
  const t = useT()
  const lang = useLang()
  const [stats, setStats] = useState<EngineStats>({ level: t('quality.auto'), bitrate: 0, dropped: 0, buffer: 0 })
  const [error, setError] = useState<string | null>(null)
  const [lineFull, setLineFull] = useState<LineFull | null>(null)
  const [preparing, setPreparing] = useState(false)
  const [embedded, setEmbedded] = useState<SubtitleTrackInfo[]>([])
  const [embeddedTrack, setEmbeddedTrackState] = useState<number | null>(null)
  const [embeddedCues, setEmbeddedCues] = useState<string[]>([])
  const chosenSub = useRef<SubtitleTrackInfo | null>(null)
  const cueUnbind = useRef<(() => void) | null>(null)
  const [audioInfo, setAudioInfo] = useState<AudioTrackInfo[]>([])
  const [attempt, setAttempt] = useState(0)
  const [offset, setOffset] = useState(0)
  const [duration, setDuration] = useState(0)

  /**
   * Feeds the overlay from whatever the player parsed out of the stream.
   *
   * Bound through `addtrack` rather than once on an event: the track element does
   * not exist yet when the subtitle list is announced, so reading `textTracks`
   * then found nothing and the cues never arrived — subtitles were on and
   * invisible. Our own loaded-from-disk track is skipped by id, since mixing the
   * two is what made them look scrambled once before. Chromium's own painting is
   * switched off in CSS, so leaving the mode alone costs nothing.
   */
  useEffect(() => {
    const video = videoRef.current
    if (!video) return
    const list = video.textTracks
    const bound = new Set<TextTrack>()

    const read = (): void => {
      const texts: string[] = []
      for (const track of bound) {
        const cues = track.activeCues
        for (let i = 0; i < (cues?.length ?? 0); i++) {
          const cue = cues?.[i] as VTTCue | undefined
          if (cue?.text) texts.push(cue.text)
        }
      }
      setEmbeddedCues(texts)
    }

    const attach = (track: TextTrack): void => {
      if (bound.has(track) || track.id === LOCAL_TRACK_ID) return
      if (track.kind !== 'subtitles' && track.kind !== 'captions') return
      bound.add(track)
      /* A disabled track is parsed by nobody, so cues would never show up. */
      if (track.mode === 'disabled') track.mode = 'hidden'
      track.addEventListener('cuechange', read)
    }

    for (let i = 0; i < list.length; i++) attach(list[i])
    const onAdd = (event: Event): void => {
      const track = (event as TrackEvent).track
      if (track instanceof TextTrack) attach(track)
    }
    list.addEventListener('addtrack', onAdd)

    return () => {
      list.removeEventListener('addtrack', onAdd)
      for (const track of bound) track.removeEventListener('cuechange', read)
    }
  }, [videoRef])

  /**
   * Starts a local HLS session at a position with a chosen track. The playlist
   * carries real segment durations, so the element gets a seekable timeline
   * instead of the unseekable single pipe this replaced.
   */
  const openLocal = useCallback(
    async (audioOrder: number, start: number): Promise<void> => {
      const video = videoRef.current
      if (!video) return
      setPreparing(true)
      const call = ++openCall.current
      const superseded = (): boolean => call !== openCall.current
      try {
        const playlist = await window.elembi.media.startHls(sourceRef.current, audioOrder, start, chosenSub.current)
        if (superseded()) return
        hlsRef.current?.destroy()
        video.pause()
        video.removeAttribute('src')
        /* MSE keeps the element same-origin, so a stale crossorigin attribute must go. */
        video.removeAttribute('crossorigin')
        video.load()
        setOffset(start)
        setAudioTrackState(audioOrder)
        const hls = new Hls({
          enableWorker: true,
          backBufferLength: 120,
          enableCEA708Captions: false
        })
        hlsRef.current = hls
        hls.loadSource(playlist)
        hls.attachMedia(video)
        /* The picture starts at the key frame before the place asked for; the first timestamp says where that is. */
        hls.on(Hls.Events.INIT_PTS_FOUND, (_e, data) => {
          if (data.id === 'main') setOffset(Math.max(0, start + data.initPTS / data.timescale - LOCAL_CLOCK_START_S))
        })
        hls.on(Hls.Events.SUBTITLE_TRACKS_UPDATED, () => {
          if (hls.subtitleTracks.length > 0 && hls.subtitleTrack < 0) hls.subtitleTrack = 0
        })
        /*
         * hls.js drops a subtitle playlist that comes in before the picture's and reads it again only a segment
         * later, so now and then a language just switched to stayed silent for seven seconds. One that is still on
         * its way needs nothing: it will find the picture's playlist there.
         */
        hls.once(Hls.Events.LEVEL_LOADED, () => {
          const order = hls.subtitleTrack
          const track = hls.subtitleTracks[order]
          if (!track?.details) return
          track.details = undefined
          hls.subtitleTrack = order
        })
        hls.on(Hls.Events.ERROR, (_e, data) => {
          if (!data.fatal) return
          if (data.type === Hls.ErrorTypes.NETWORK_ERROR) hls.startLoad()
          else if (data.type === Hls.ErrorTypes.MEDIA_ERROR) hls.recoverMediaError()
          else setError(t('err.localFailed'))
        })
        void video.play().catch(() => undefined)

      } catch (e) {
        /* A session replaced by a newer seek or title is cancelled on purpose, not a failure to show. */
        if (!superseded() && !isCancelledError(e)) {
          const fallback = e instanceof Error ? e.message : t('err.localStart')
          const health = await window.elembi.iptv.checkLine().catch(() => null)
          const full = lineFailure(health, t, '') ? null : await fullLine()
          if (superseded()) return
          setLineFull(full)
          setError(full ? t('lineFull.body', { active: full.others, max: full.max }) : lineFailure(health, t, fallback))
        }
      } finally {
        if (!superseded()) setPreparing(false)
      }
    },
    [videoRef, t]
  )

  useEffect(() => {
    const video = videoRef.current
    if (!video) return

    sourceRef.current = url
    setError(null)
    setLineFull(null)
    setLevels([])
    setAudioTracks([])
    setEmbedded([])
    setEmbeddedTrackState(null)
    setEmbeddedCues([])
    cueUnbind.current?.()
    cueUnbind.current = null
    chosenSub.current = null
    setAudioInfo([])
    setSubtitleTracks([])
    setOffset(0)
    setDuration(0)
    setAudioTrackState(0)
    setCurrentLevel(-1)
    setStats({ level: t('quality.auto'), bitrate: 0, dropped: 0, buffer: 0 })
    openCall.current++

    if (suspended) {
      setPreparing(false)
      return
    }

    /* The stream carries the refused password too: nothing is requested until the viewer deals with the line. */
    const held = lineFailure(lineRef.current, t, '')
    if (held) {
      setError(held)
      return
    }

    let cancelled = false
    const isHls = /\.m3u8(\?|$)/i.test(url)

    /* Our own connection on the line, from the first picture until the title closes, so the panel's count is read fairly. */
    let counted = false
    const handlePlaying = (): void => {
      if (counted) return
      counted = true
      void window.elembi.iptv.ownStream(true).catch(() => undefined)
    }
    video.addEventListener('playing', handlePlaying)
    const releaseLine = (): void => {
      video.removeEventListener('playing', handlePlaying)
      if (counted) void window.elembi.iptv.ownStream(false).catch(() => undefined)
    }

    if (isHls && Hls.isSupported()) {
      setMode('hls')
      const hls = new Hls({
        enableWorker: true,
        lowLatencyMode: false,
        backBufferLength: 90,
        enableCEA708Captions: false
      })
      hlsRef.current = hls
      hls.loadSource(url)
      hls.attachMedia(video)

      hls.on(Hls.Events.MANIFEST_PARSED, () => {
        setLevels(hls.levels.map((level, index) => ({ index, height: level.height ?? 0, bitrate: level.bitrate ?? 0 })))
        setAudioTracks(
          hls.audioTracks.map((track, i) => ({
            id: i,
            label: [track.name, track.lang].filter(Boolean).join(' · ') || t('track.audio', { n: i + 1 })
          }))
        )
        setAudioTrackState(hls.audioTrack)
        setSubtitleTracks(
          hls.subtitleTracks.map((track, i) => ({
            id: i,
            label: [track.name, track.lang].filter(Boolean).join(' · ') || t('track.subtitle', { n: i + 1 })
          }))
        )
        setSubtitleTrackState(hls.subtitleTrack)
      })
      hls.on(Hls.Events.LEVEL_SWITCHED, (_e, data) => {
        const level = hls.levels[data.level]
        setStats((prev) => ({ ...prev, level: level?.height ? `${level.height}p` : t('quality.auto'), bitrate: level?.bitrate ?? 0 }))
      })
      /* One account check, not more stream requests, tells a refused password or a block from a bad stream. */
      const explainFailure = (): void => {
        hls.stopLoad()
        void window.elembi.iptv
          .checkLine()
          .catch(() => null)
          .then(async (health) => {
            const full = lineFailure(health, t, '') ? null : await fullLine()
            if (cancelled) return
            setLineFull(full)
            setError(full ? t('lineFull.body', { active: full.others, max: full.max }) : lineFailure(health, t, t('err.streamFailed')))
          })
      }
      let networkRetries = 0
      hls.on(Hls.Events.FRAG_LOADED, () => {
        networkRetries = 0
      })
      hls.on(Hls.Events.ERROR, (_e, data) => {
        if (!data.fatal) return
        if (data.type === Hls.ErrorTypes.NETWORK_ERROR) {
          const refused = (data.response?.code ?? 0) >= 400
          if (!refused && networkRetries < MAX_STREAM_RETRIES) {
            networkRetries++
            hls.startLoad()
          } else explainFailure()
        } else if (data.type === Hls.ErrorTypes.MEDIA_ERROR) hls.recoverMediaError()
        else explainFailure()
      })

      return () => {
        cancelled = true
        releaseLine()
        hls.destroy()
        hlsRef.current = null
      }
    }

    /*
     * Progressive files: Chromium exposes no audio-track API and decodes neither
     * AC-3 nor E-AC-3, so anything with several tracks or an unsupported codec
     * goes through the local ffmpeg pipe instead.
     */
    /*
     * A file handed straight to the element: a refusal (HTTP 602 on a full line, a 4K MKV the probe could not
     * read) only shows as the element's error, and without this the loader stayed up for good. Named from the
     * kept account answer; no account check is added here, so the panel hears nothing more.
     */
    const handleNativeError = (): void => {
      if (cancelled || !video.error) return
      void fullLine().then((full) => {
        if (cancelled) return
        setLineFull(full)
        setError(full ? t('lineFull.body', { active: full.others, max: full.max }) : t('err.streamFailed'))
      })
    }
    video.addEventListener('error', handleNativeError)

    const start = async (): Promise<void> => {
      const canRemux = await window.elembi.media.available().catch(() => false)
      if (cancelled) return

      if (!canRemux) {
        setMode('native')
        video.removeAttribute('crossorigin')
        if (/\.ts(\?|$)/i.test(url)) {
          setError(t('err.mpegts'))
          return
        }
        video.src = url
        return
      }

      let probeFailed = false
      const info = await window.elembi.media.probe(url).catch(() => {
        probeFailed = true
        return null
      })
      if (cancelled) return
      /*
       * A probe refused by a full line (HTTP 602) leaves no other trace: the element would sit on it. The kept
       * account answer, not a new request, says whether that is why.
       */
      if (probeFailed) {
        const full = await fullLine()
        if (cancelled) return
        if (full) {
          setLineFull(full)
          setError(t('lineFull.body', { active: full.others, max: full.max }))
          return
        }
      }
      setAudioInfo(info?.audio ?? [])
      /*
       * The interface language by default when the file carries it and the audio
       * is in something else — picking a language nobody asked for is worse than
       * showing nothing, and subtitles over a dub you understand are in the way.
       */
      const usable = (info?.subtitles ?? []).filter((track) => track.text)
      setEmbedded(usable)
      const wanted = lang === 'tr' ? 'tur' : 'eng'
      const audioLang = info?.audio[0]?.language ?? null
      const preferred = audioLang === wanted ? null : (usable.find((track) => track.language === wanted) ?? null)
      chosenSub.current = preferred
      setEmbeddedTrackState(preferred?.order ?? null)

      if (!info || (!info.needsRemux && !forceRemuxRef.current)) {
        setMode('native')
        /* The provider sends no CORS headers, so the element must stay untapped. */
        video.removeAttribute('crossorigin')
        video.src = url
        if (info?.audio.length === 1) setAudioTracks([{ id: 0, label: audioTrackLabel(info.audio[0], 0, t) }])
        return
      }

      setMode('remux')
      setDuration(info.duration)
      setAudioTracks(info.audio.map((track, index) => ({ id: track.order, label: audioTrackLabel(track, index, t) })))
      /* Same bounds as the controls use for native files: past ten seconds, short of the end. */
      const resume = resumeRef.current ?? 0
      await openLocal(0, resume > 10 && resume < info.duration * FINISHED_RATIO ? resume : 0)
    }

    void start()
    return () => {
      cancelled = true
      releaseLine()
      video.removeEventListener('error', handleNativeError)
      /* A local stream left attached answers its closed session by taking the element back from the next title. */
      hlsRef.current?.destroy()
      hlsRef.current = null
      void window.elembi.media.stop().catch(() => undefined)
      video.removeAttribute('src')
      video.load()
    }
  }, [url, attempt, videoRef, openLocal, lang, t, suspended])

  useEffect(() => {
    const timer = window.setInterval(() => {
      const video = videoRef.current
      if (!video) return
      const quality = video.getVideoPlaybackQuality?.()
      let buffer = 0
      for (let i = 0; i < video.buffered.length; i++) {
        if (video.buffered.start(i) <= video.currentTime && video.buffered.end(i) >= video.currentTime) {
          buffer = video.buffered.end(i) - video.currentTime
        }
      }
      /* The decoded picture, so remuxed and native files show a real resolution
         instead of "auto"; HLS keeps the level it switched to, with its bitrate. */
      const decoded = video.videoHeight ? `${video.videoHeight}p` : null
      setStats((prev) => ({
        ...prev,
        level: hlsRef.current && hlsRef.current.currentLevel >= 0 ? prev.level : (decoded ?? prev.level),
        dropped: quality?.droppedVideoFrames ?? 0,
        buffer
      }))
    }, STATS_INTERVAL_MS)
    return () => window.clearInterval(timer)
  }, [videoRef])

  const setLevel = useCallback((index: number): void => {
    if (hlsRef.current) hlsRef.current.currentLevel = index
    setCurrentLevel(index)
  }, [])

  const setAudioTrack = useCallback(
    (id: number): void => {
      if (mode === 'remux') {
        const video = videoRef.current
        void openLocal(id, offset + (video?.currentTime ?? 0))
        return
      }
      if (hlsRef.current) hlsRef.current.audioTrack = id
      setAudioTrackState(id)
    },
    [mode, offset, openLocal, videoRef]
  )

  const setSubtitleTrack = useCallback((id: number): void => {
    if (hlsRef.current) hlsRef.current.subtitleTrack = id
    setSubtitleTrackState(id)
  }, [])

  /**
   * Inside the produced window the playlist is seekable, so the element handles
   * it instantly and exactly. Only a jump past what ffmpeg has written restarts
   * the session.
   */
  const seek = useCallback(
    (seconds: number): void => {
      const video = videoRef.current
      const target = Math.max(0, seconds)
      const local = target - offset
      if (video && local >= 0 && video.seekable.length > 0 && local <= video.seekable.end(video.seekable.length - 1)) {
        video.currentTime = local
        return
      }
      void openLocal(audioTrack, target)
    },
    [audioTrack, offset, openLocal, videoRef]
  )

  /*
   * ffmpeg's webvtt muxer carries one stream per group, so another language means
   * another session — the same cost as changing audio track, and rare enough.
   */
  const setEmbeddedTrack = useCallback(
    (order: number | null): void => {
      const next = order === null ? null : (embedded.find((track) => track.order === order) ?? null)
      chosenSub.current = next
      setEmbeddedTrackState(next?.order ?? null)
      setEmbeddedCues([])
      const at = offset + (videoRef.current?.currentTime ?? 0)
      void openLocal(audioTrack, at)
    },
    [embedded, audioTrack, offset, openLocal, videoRef]
  )

  const timeline: Timeline | null = mode === 'remux' ? { offset, duration, seek } : null

  return {
    mode,
    adaptive: mode === 'hls',
    levels,
    currentLevel,
    setLevel,
    audioTracks,
    audioTrack,
    setAudioTrack,
    subtitleTracks,
    subtitleTrack,
    setSubtitleTrack,
    stats,
    preparing,
    error,
    timeline,
    embedded,
    embeddedTrack,
    setEmbeddedTrack,
    embeddedCues,
    audioLanguage: audioInfo.find((track) => track.order === audioTrack)?.language ?? null,
    retry: () => setAttempt((n) => n + 1),
    lineFull
  }
}
