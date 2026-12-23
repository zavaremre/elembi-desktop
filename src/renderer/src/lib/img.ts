const BASE = 'https://image.tmdb.org/t/p'

export type PosterSize = 'w185' | 'w342' | 'w500' | 'w780'
export type StillSize = 'w300' | 'w780' | 'w1280' | 'original'

export function poster(path: string | null | undefined, size: PosterSize = 'w342'): string | null {
  return path ? `${BASE}/${size}${path}` : null
}
export function backdrop(path: string | null | undefined, size: StillSize = 'w780'): string | null {
  return path ? `${BASE}/${size}${path}` : null
}

/**
 * TMDB's 'original' backdrop is 1920 or 3840 px wide; it is listed as 3840 so the browser takes it
 * whenever w1280 would be stretched, which on a 2x screen is any picture wider than 640 CSS px.
 */
const ORIGINAL_BACKDROP_W = 3840

/** A backdrop drawn wide: w1280 where that covers every device pixel, TMDB's original file above it. */
export function wideSet(path: string): { src: string; srcSet: string } {
  return {
    src: `${BASE}/original${path}`,
    srcSet: `${BASE}/w1280${path} 1280w, ${BASE}/original${path} ${ORIGINAL_BACKDROP_W}w`
  }
}

/** The same for a title that may have none. */
export function backdropSet(path: string | null | undefined): { src: string; srcSet: string } | null {
  return path ? wideSet(path) : null
}

/** TMDB's 'original' poster is 2000 px wide, some older ones 1000. */
const ORIGINAL_POSTER_W = 2000

/** A poster drawn as high as the window: w780 where that is enough, TMDB's original file above it. */
export function posterSet(path: string): { src: string; srcSet: string } {
  return {
    src: `${BASE}/original${path}`,
    srcSet: `${BASE}/w780${path} 780w, ${BASE}/original${path} ${ORIGINAL_POSTER_W}w`
  }
}

/** Where a picture can be seen on its own, in the size TMDB has it: what sharing one hands on. */
export const pictureLink = (path: string): string => `${BASE}/original${path}`

const VECTOR_FILE = /\.svg$/i

/**
 * A title's logo, drawn up to 520 CSS px wide: w500 on a 1x screen, w1280 above it. TMDB gives both sizes for every
 * logo, a small one enlarged; its original file can be 7900 px wide and several megabytes. A logo kept as SVG is
 * asked for as PNG, which TMDB renders at the size asked for.
 */
export function logoSet(path: string | null | undefined): { src: string; srcSet: string } | null {
  if (!path) return null
  const file = path.replace(VECTOR_FILE, '.png')
  return { src: `${BASE}/w500${file}`, srcSet: `${BASE}/w500${file} 1x, ${BASE}/w1280${file} 2x` }
}
