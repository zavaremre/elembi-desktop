import { titleArtTone } from '@shared/titleArt'
import type { FavoriteKind } from '@shared/types'

/** What a card stands for: the provider's film or series, or TMDB's movie or tv. */
export type TitleArtKind = 'vod' | 'series' | 'movie' | 'tv'

/*
 * A tone's background, kept per tone: the same ten strings for every card of a 10 000-title grid. The first
 * layer lights the top corner a touch, the second settles the foot, where a title sits. The same layers as
 * elembi-mobile apps/native/src/components/titleArtBackground.ts.
 */
const backgrounds = new Map<string, string>()

/** The layered gradient of a title drawn without artwork (TitleArt, TitleTone), from its shown name. */
export function titleArtBackground(title: string): string {
  const tone = titleArtTone(title)
  const known = backgrounds.get(tone.top)
  if (known) return known
  const background = [
    'linear-gradient(200deg, rgba(255,255,255,0.07) 0%, rgba(255,255,255,0) 45%)',
    'linear-gradient(to bottom, rgba(0,0,0,0) 45%, rgba(0,0,0,0.32) 100%)',
    `linear-gradient(160deg, ${tone.top} 0%, ${tone.bottom} 100%)`
  ].join(', ')
  backgrounds.set(tone.top, background)
  return background
}

/** A favourite's kind as a typographic poster's caption reads it; a channel has none. */
export function favoriteArtKind(kind: FavoriteKind): TitleArtKind | undefined {
  if (kind === 'live') return undefined
  return kind === 'series' || kind === 'tmdb-tv' ? 'series' : 'vod'
}
