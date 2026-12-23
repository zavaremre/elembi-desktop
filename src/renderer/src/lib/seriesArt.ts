import { poster } from './img'

/** A panel's address that is blank or only spaces is no picture. */
const present = (url: string | null | undefined): string | null => url?.trim() || null

/**
 * A series' poster: TMDB's, else the provider's cover. Null when neither has one: the card then stands on the title's
 * own tone, never on an empty box.
 */
export function titlePoster(tmdbPoster: string | null | undefined, providerCover: string | null | undefined): string | null {
  return poster(tmdbPoster, 'w500') ?? present(providerCover)
}
