const BASE = 'https://image.tmdb.org/t/p'

export type PosterSize = 'w185' | 'w342' | 'w500'
export type StillSize = 'w300' | 'w780' | 'w1280' | 'original'

export function poster(path: string | null | undefined, size: PosterSize = 'w342'): string | null {
  return path ? `${BASE}/${size}${path}` : null
}
export function backdrop(path: string | null | undefined, size: StillSize = 'w780'): string | null {
  return path ? `${BASE}/${size}${path}` : null
}
export function logo(path: string | null | undefined, size: 'w300' | 'w500' = 'w500'): string | null {
  return path ? `${BASE}/${size}${path}` : null
}

/**
 * TMDB's 'original' backdrop is 1920 or 3840 px wide; it is listed as 3840 so the browser takes it
 * whenever w1280 would be stretched, which on a 2x screen is any picture wider than 640 CSS px.
 */
const ORIGINAL_BACKDROP_W = 3840

/** A backdrop drawn wide: w1280 where that covers every device pixel, TMDB's original file above it. */
export function backdropSet(path: string | null | undefined): { src: string; srcSet: string } | null {
  if (!path) return null
  return {
    src: `${BASE}/original${path}`,
    srcSet: `${BASE}/w1280${path} 1280w, ${BASE}/original${path} ${ORIGINAL_BACKDROP_W}w`
  }
}


/** TMDB's original logos run from about 1000 to 4000 px wide; listed at 2000 so a 2x screen takes it over w500. */
const ORIGINAL_LOGO_W = 2000

/** A title's logo drawn large (the home hero, up to 610 CSS px wide): w500 on a 1x screen, the original file above. */
export function logoSet(path: string | null | undefined): { src: string; srcSet: string } | null {
  if (!path) return null
  return { src: `${BASE}/original${path}`, srcSet: `${BASE}/w500${path} 500w, ${BASE}/original${path} ${ORIGINAL_LOGO_W}w` }
}
