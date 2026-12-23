import { useState } from 'react'
import { Art } from './Art'
import { PersonPlaceholder } from './PersonPlaceholder'
import { useT } from '@/i18n'
import { poster } from '@/lib/img'

interface PersonPhotosProps {
  name: string
  photos: string[]
  loading: boolean
}

/**
 * The portrait at the top of someone's page, with the rest of their photos as
 * thumbnails under it to switch to. A single portrait stands alone; none at
 * all leaves a drawn figure in the frame, so the name never jumps sideways.
 */
export function PersonPhotos({ name, photos, loading }: PersonPhotosProps): React.JSX.Element {
  const t = useT()
  const [index, setIndex] = useState(0)
  /* A shorter list for the next person can leave the index past the end. */
  const shown = photos[index] ?? photos[0] ?? null

  return (
    <div className="w-[calc(var(--u)*400)] shrink-0">
      <Art
        src={loading ? null : poster(shown, 'w500')}
        alt={name}
        shape="poster"
        flat
        fallback={loading ? null : <PersonPlaceholder />}
        className="rounded-[18px] shadow-[0_30px_70px_-30px_rgba(0,0,0,.9)]"
      />
      {photos.length > 1 ? (
        <div className="mt-3 flex flex-wrap gap-2">
          {photos.map((path, i) => (
            <button
              key={path}
              type="button"
              onClick={() => setIndex(i)}
              aria-label={t('person.photo', { n: i + 1 })}
              aria-pressed={path === shown}
              className={`w-11 overflow-hidden rounded-[8px] border-2 transition-opacity ${
                path === shown ? 'border-white opacity-100' : 'border-transparent opacity-55 hover:opacity-90'
              }`}
            >
              <Art src={poster(path, 'w185')} alt="" shape="poster" flat />
            </button>
          ))}
        </div>
      ) : null}
    </div>
  )
}
