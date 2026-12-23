import { useEffect, useLayoutEffect, useRef } from 'react'

interface PreviewSoundOptions {
  /** The title the element plays; another one in the preview starts silent again. */
  targetKey: string
  isPreview: boolean
  isFull: boolean
  setMuted: (isMuted: boolean) => void
}

/**
 * A channel picked from the list starts silent in its frame, and gets its sound when it is opened in full. The
 * viewer's own press on the sound button, in either place, is theirs: opening in full does not undo it.
 */
export function usePreviewSound({ targetKey, isPreview, isFull, setMuted }: PreviewSoundOptions): { release: () => void } {
  const isSilenced = useRef(false)

  /* Before the engine opens the stream, which it does in an effect: no first second of sound. */
  useLayoutEffect(() => {
    if (!isPreview) return
    isSilenced.current = true
    setMuted(true)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only a new title is silenced, not the way back from full
  }, [targetKey])

  useEffect(() => {
    if (!isFull || !isSilenced.current) return
    isSilenced.current = false
    setMuted(false)
  }, [isFull, setMuted])

  return {
    release: () => {
      isSilenced.current = false
    }
  }
}
