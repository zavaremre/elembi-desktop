import { backdrop, poster } from './img'

/*
 * The pictures a series page shows, each with the provider's own as the stand-in when TMDB has none. With neither,
 * the caller draws a typographic one (TitleArt beside the title, EpisodeArt in an episode's row), never an empty box.
 */

/** A panel's address that is blank or only spaces is no picture. */
const present = (url: string | null | undefined): string | null => url?.trim() || null

/**
 * The poster at the right of a series' (or film's) title: TMDB's, else the provider's cover. Emre, 2026-12-20, on a
 * series page with only the blurred backdrop behind it: "Afiş gelmiyor."
 */
export function titlePoster(tmdbPoster: string | null | undefined, providerCover: string | null | undefined): string | null {
  return poster(tmdbPoster, 'w500') ?? present(providerCover)
}

/**
 * An episode's 16:9 still in its row: TMDB's, else the panel's picture of the episode. w780 keeps it sharp at the
 * row's 320 px on a 2x screen; the player asks for the same size, so it is one download.
 */
export function episodeStill(tmdbStill: string | null | undefined, providerStill: string | null | undefined): string | null {
  return backdrop(tmdbStill, 'w780') ?? present(providerStill)
}
