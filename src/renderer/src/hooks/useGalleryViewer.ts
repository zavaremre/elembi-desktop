import { useEffect, useRef, useState } from 'react'
import { galleryKeyTarget, largePicture } from '@/lib/gallery'
import type { TitlePicture } from '@shared/types'

interface GalleryPosition {
  at: number
  show: (at: number) => void
  /** One back (-1) or on (1), round from the last to the first. */
  step: (by: -1 | 1) => void
}

/** Which picture the large view shows, moved by the arrow keys, Home and End, with the ones beside it fetched ahead. */
export function useGalleryViewer(gallery: readonly TitlePicture[], start: number): GalleryPosition {
  const [at, setAt] = useState(start)
  const count = gallery.length
  const position = useRef(at)
  position.current = at

  /* Before the strip's own arrow keys, which stop at its ends (useChipScroller): there is one picture on show, not two. */
  useEffect(() => {
    const handleKey = (event: KeyboardEvent): void => {
      const target = event.metaKey || event.ctrlKey || event.altKey ? null : galleryKeyTarget(event.key, position.current, count)
      if (target === null) return
      event.preventDefault()
      event.stopImmediatePropagation()
      setAt(target)
    }
    window.addEventListener('keydown', handleKey, true)
    return () => window.removeEventListener('keydown', handleKey, true)
  }, [count])

  useEffect(() => {
    for (const beside of [at + 1, at - 1]) {
      const { src, srcSet, sizes } = largePicture(gallery[(beside + count) % count])
      const image = new Image()
      image.sizes = sizes
      image.srcset = srcSet
      image.src = src
    }
  }, [at, count, gallery])

  return { at, show: setAt, step: (by) => setAt((now) => (now + by + count) % count) }
}
