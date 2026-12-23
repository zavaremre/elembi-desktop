import { useCallback, useEffect, useRef, useState } from 'react'
import { cueLines, cuesAt } from '@/lib/subtitleTiming'
import { LOCAL_TRACK_ID } from './useSubtitles'

export interface StreamCues {
  lines: string[]
  /** Lets go of the tracks there are now, for a track or a title that is left; what comes after them is read again. */
  clear: () => void
}

/** The browser says when a line starts and ends, not when a moved one does, so those are looked for. */
const READ_EVERY_MS = 100

const isSame = (a: string[], b: string[]): boolean => a.length === b.length && a.every((line, i) => line === b[i])

/**
 * Feeds the overlay from whatever the player parsed out of the stream.
 *
 * Bound through `addtrack` rather than once on an event: the track element does
 * not exist yet when the subtitle list is announced, so reading `textTracks`
 * then found nothing and the cues never arrived — subtitles were on and
 * invisible. Our own loaded-from-disk track is skipped by id, since mixing the
 * two is what made them look scrambled once before. Chromium's own painting is
 * switched off in CSS, so leaving the mode alone costs nothing.
 *
 * A delay moves only the moment the lines are read at. The stream stays as it is: nothing is asked for again, and a
 * step shows at once.
 */
export function useStreamCues(videoRef: React.RefObject<HTMLVideoElement | null>, delay: number): StreamCues {
  const [lines, setLines] = useState<string[]>([])
  /** The old session plays on until the new one is ready, and its track would go on speaking the language just left. */
  const released = useRef(new WeakSet<TextTrack>())

  useEffect(() => {
    const video = videoRef.current
    if (!video) return
    const list = video.textTracks
    const bound = new Set<TextTrack>()

    const read = (): void => {
      const next: string[] = []
      /* The element's own list: a track of a session already closed keeps its cues but is no longer in it. */
      for (let i = 0; i < list.length; i++) {
        const track = list[i]
        if (!bound.has(track) || released.current.has(track)) continue
        next.push(...cueLines(delay === 0 ? track.activeCues : cuesAt(track.cues, video.currentTime - delay)))
      }
      setLines((shown) => (isSame(shown, next) ? shown : next))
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
    read()
    const timer = delay === 0 ? null : window.setInterval(read, READ_EVERY_MS)

    return () => {
      list.removeEventListener('addtrack', onAdd)
      for (const track of bound) track.removeEventListener('cuechange', read)
      if (timer !== null) window.clearInterval(timer)
    }
  }, [videoRef, delay])

  const clear = useCallback((): void => {
    const list = videoRef.current?.textTracks
    for (let i = 0; i < (list?.length ?? 0); i++) {
      const track = list?.[i]
      if (track) released.current.add(track)
    }
    setLines([])
  }, [videoRef])

  return { lines, clear }
}
