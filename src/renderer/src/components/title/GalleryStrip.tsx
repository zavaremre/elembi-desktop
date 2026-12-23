import { useEffect, useRef } from 'react'
import { useT } from '@/i18n'
import { Art } from '../Art'
import { ChipScroller } from '../ChipScroller'
import { pictureName, smallPicture } from '@/lib/gallery'
import type { TitlePicture } from '@shared/types'

interface GalleryStripProps {
  gallery: readonly TitlePicture[]
  at: number
  onShow: (at: number) => void
}

/** Every picture small, the one on show brought into sight. One stop for Tab: the arrow keys move along it. */
export function GalleryStrip({ gallery, at, onShow }: GalleryStripProps): React.JSX.Element {
  const t = useT()
  const strip = useRef<HTMLDivElement>(null)

  /* The keyboard stays on the picture it has moved to. */
  useEffect(() => {
    if (!strip.current?.contains(document.activeElement)) return
    strip.current.querySelector<HTMLButtonElement>('[aria-pressed="true"]')?.focus({ preventScroll: true })
  }, [at])

  return (
    <div ref={strip} className="gallery-strip">
      <ChipScroller label={t('gallery.title')} reveal={gallery[at].path}>
        {gallery.map((picture, index) => (
          <button
            key={picture.path}
            type="button"
            // Brought into sight and moved between as a chip of the row is (useChipScroller CHIP_ATTRIBUTE).
            data-chip=""
            tabIndex={index === at ? 0 : -1}
            onClick={() => onShow(index)}
            aria-pressed={index === at}
            aria-label={pictureName(gallery, picture, t)}
            className={`gallery-thumb is-${picture.kind}`}
          >
            <Art src={smallPicture(picture, 'thumb')} alt="" shape="fill" flat />
          </button>
        ))}
      </ChipScroller>
    </div>
  )
}
