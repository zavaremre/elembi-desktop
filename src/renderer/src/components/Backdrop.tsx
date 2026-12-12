import { Art } from './Art'
import { backdrop } from '@/lib/img'

interface BackdropProps {
  /** The TMDB backdrop path. */
  path: string | null | undefined
  alt: string
}

/**
 * A stage's backdrop at its own 16:9 at most. Spread over a stage wider than
 * that (the app full screen), a backdrop was scaled up until it was cropped
 * hard and read as stretched; now its sides melt into a blurred, dimmed copy
 * of itself, so the frame never shows as a box.
 */
export function Backdrop({ path, alt }: BackdropProps): React.JSX.Element {
  const halo = backdrop(path, 'w300')
  return (
    <div className="backdrop-frame">
      {halo ? <img src={halo} alt="" aria-hidden="true" draggable={false} className="backdrop-halo" /> : null}
      <div className="backdrop-stage">
        <Art src={backdrop(path, 'original')} alt={alt} shape="fill" anchor="top" flat />
      </div>
    </div>
  )
}
