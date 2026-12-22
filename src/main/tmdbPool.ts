import { createPacedPool } from './pacedPool'

/** At once, for the page on screen and for the rest; some 33 a second in all, as TMDB takes about 40. */
const CONCURRENCY = 6
const SPACING_MS = 30

/** The one queue for what is asked of TMDB by the hundred, and for anything that must not be asked on top of it. */
export const tmdbPool = createPacedPool({ concurrency: CONCURRENCY, spacingMs: SPACING_MS })
