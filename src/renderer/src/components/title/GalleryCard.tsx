import { useT } from '@/i18n'
import { Art } from '../Art'
import { SeeAllLink } from '../SeeAllLink'
import { TitleCard } from './TitleCard'
import { pictureName, smallPicture, type GalleryTiles } from '@/lib/gallery'
import type { TitlePicture } from '@shared/types'

interface GalleryCardProps {
  /** All of the title's pictures, to name each tile by its place among them. */
  gallery: readonly TitlePicture[]
  tiles: GalleryTiles
  /** Opens the large view at a picture. */
  onOpen: (picture: TitlePicture) => void
}

/** "Galeri": a poster and a few scenes of the title, each opening large. */
export function GalleryCard({ gallery, tiles, onOpen }: GalleryCardProps): React.JSX.Element {
  const t = useT()
  const title = t('gallery.title')
  return (
    <TitleCard title={title} action={<SeeAllLink title={title} onClick={() => onOpen(gallery[0])} />} className="is-gallery">
      <div className={`gallery-tiles is-${tiles.layout}`}>
        {tiles.pictures.map((picture) => (
          <button
            key={picture.path}
            type="button"
            onClick={() => onOpen(picture)}
            aria-haspopup="dialog"
            aria-label={pictureName(gallery, picture, t)}
            className={`gallery-tile is-${picture.kind}`}
          >
            <Art src={smallPicture(picture, 'tile')} alt="" shape="fill" flat />
          </button>
        ))}
      </div>
    </TitleCard>
  )
}
