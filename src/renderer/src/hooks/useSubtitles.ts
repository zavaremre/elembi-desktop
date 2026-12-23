import { useCallback, useEffect, useState } from 'react'
import { isCancelledError } from '@shared/cancelled'
import type { SubtitleFile } from '@shared/types'
import { cueLines, cuesAt, retimeVtt } from '@/lib/subtitleTiming'
import { useSubtitleDelay, type SubtitleDelay } from './useSubtitleDelay'

export interface SubtitleState {
  active: string | null
  /** Text of the cues active right now, read only from our own track. */
  cues: string[]
  delay: SubtitleDelay
  busy: boolean
  error: string | null
  loadLocal: () => void
  clear: () => void
}

/** Marks the track this hook owns, so the engine ignores it when reading cues. */
export const LOCAL_TRACK_ID = 'elembi-local-subtitle'

/**
 * Subtitles the viewer loaded from disk. Tracks carried inside the video are
 * handled by the player engine instead, because they ride inside the stream and
 * the player aligns them itself.
 */
export function useSubtitles(
  videoRef: React.RefObject<HTMLVideoElement | null>,
  /**
   * Identifies the title the timing belongs to, so a sync found by hand is
   * remembered. Episodes of one series share a key: they come from the same
   * release, so the offset carries over.
   */
  syncKey: string,
  /** Remux playback restarts at zero, so cues must move back by the offset. */
  timelineOffset = 0
): SubtitleState {
  const [file, setFile] = useState<SubtitleFile | null>(null)
  const [cues, setCues] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const delay = useSubtitleDelay(syncKey)
  /* The file is timed against the whole film, while the element plays from the seek point. */
  const shift = delay.seconds - timelineOffset

  useEffect(() => {
    const video = videoRef.current
    if (!video || !file) return
    const url = URL.createObjectURL(new Blob([retimeVtt(file.vtt, shift)], { type: 'text/vtt' }))
    const node = document.createElement('track')
    node.kind = 'subtitles'
    node.id = LOCAL_TRACK_ID
    node.label = file.label
    node.srclang = 'tr'
    node.src = url
    video.appendChild(node)
    /*
     * Reading cues from this track alone, never from video.textTracks: the
     * element can carry tracks we did not create, and mixing them in is what
     * made the subtitles look scrambled.
     */
    const { track } = node
    /*
     * Hidden, never showing: the app draws the cues itself. The mode is set at
     * once rather than on load, because a track left showing even briefly makes
     * the browser paint its own copy on top of ours.
     */
    track.mode = 'hidden'
    const handleLoad = (): void => {
      track.mode = 'hidden'
      /* On a paused picture no line starts, and the one that belongs to it would wait for play. */
      setCues(cueLines(cuesAt(track.cues, video.currentTime)))
    }
    const handleCueChange = (): void => setCues(cueLines(track.activeCues))
    node.addEventListener('load', handleLoad)
    track.addEventListener('cuechange', handleCueChange)

    return () => {
      node.removeEventListener('load', handleLoad)
      track.removeEventListener('cuechange', handleCueChange)
      node.remove()
      URL.revokeObjectURL(url)
      setCues([])
    }
  }, [videoRef, file, shift])

  const loadLocal = useCallback((): void => {
    setError(null)
    setBusy(true)
    window.elembi.subs
      .openLocal()
      .then((opened) => {
        if (opened) setFile(opened)
      })
      .catch((e: unknown) => {
        if (!isCancelledError(e)) setError(e instanceof Error ? e.message : String(e))
      })
      .finally(() => setBusy(false))
  }, [])

  const clear = useCallback((): void => setFile(null), [])

  return { active: file?.label ?? null, cues, delay, busy, error, loadLocal, clear }
}
