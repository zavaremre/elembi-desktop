import { useState } from 'react'
import { useT } from '@/i18n'
import { Art } from '../Art'
import { largePicture } from '@/lib/gallery'
import type { TitlePicture } from '@shared/types'

interface GalleryPictureProps {
  picture: TitlePicture
  name: string
}

/** One picture as large as the window lets it be, whole; a way to try again where it would not load. */
export function GalleryPicture({ picture, name }: GalleryPictureProps): React.JSX.Element {
  const t = useT()
  const [attempt, setAttempt] = useState(0)
  return (
    <Art
      key={attempt}
      {...largePicture(picture)}
      priority
      alt={name}
      shape="box"
      flat
      className={`gallery-picture is-${picture.kind}`}
      fallback={
        <div className="absolute inset-0 z-1 flex flex-col items-center justify-center gap-4 p-6 text-center">
          <p role="alert" className="text-16 font-medium text-tx2">
            {t('gallery.failed')}
          </p>
          <button type="button" onClick={() => setAttempt((count) => count + 1)} className="btn-glass is-plain">
            {t('common.retry')}
          </button>
        </div>
      }
    />
  )
}
