import { useState, type CSSProperties, type ReactNode } from 'react'
import { logoSet } from '@/lib/img'

interface TitleLogoProps {
  /** TMDB's path of the logo, when it has one. */
  path: string | null | undefined
  /** The name the logo spells, for a screen reader. */
  title: string
  className: string
  style?: CSSProperties
  /** Told the picture's shape (width / height) once it has loaded. */
  onShape?: (path: string, ratio: number) => void
  /** The name set in type: shown when there is no logo, and when the logo cannot be drawn. */
  children: ReactNode
}

/** A title's logo art, or its name in type. One of the two always shows: a logo that fails gives way to the name. */
export function TitleLogo({ path, title, className, style, onShape, children }: TitleLogoProps): React.JSX.Element {
  /* Which logo failed rather than that one did, so the next title's logo gets its own try. */
  const [failedPath, setFailedPath] = useState<string | null>(null)
  const art = logoSet(path)
  if (!path || !art || failedPath === path) return <>{children}</>

  return (
    <img
      key={path}
      src={art.src}
      srcSet={art.srcSet}
      alt={title}
      draggable={false}
      className={className}
      style={style}
      onError={() => setFailedPath(path)}
      onLoad={({ currentTarget: { naturalWidth, naturalHeight } }) => {
        /* Loaded, yet nothing to draw: a vector file that gives no size. */
        if (naturalWidth === 0 || naturalHeight === 0) setFailedPath(path)
        else onShape?.(path, naturalWidth / naturalHeight)
      }}
    />
  )
}
