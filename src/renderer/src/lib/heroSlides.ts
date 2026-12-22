import { splitTitleYear } from '@shared/title'
import type { TmdbItem, VodItem } from '@shared/types'
import { buildTitleGroups, onePerTitle } from './titleGroups'

/**
 * One slide of the home hero. Most are TMDB's popular films the provider carries; when none of those is at
 * the provider (a small catalogue, the demo panel App Review sees) the provider's newest films stand in.
 */
export type HeroSlide = TmdbItem & {
  /** The provider's entry the slide plays, when it came from the provider's own list. */
  vod?: VodItem
  /** The provider's own artwork, set only when TMDB does not know the title; such a slide opens the provider page. */
  cover?: string
}

/**
 * The provider's newest films that have a picture of their own, newest first, one per film. Joined by their names
 * alone: the hero must not change its slides whenever TMDB answers for some other title.
 */
export function newestWithArt(films: readonly VodItem[], count: number): VodItem[] {
  const newest = films
    .filter((item) => item.kind === 'vod' && Boolean(item.cover))
    .sort((a, b) => (b.added ?? 0) - (a.added ?? 0))
  return onePerTitle(newest, buildTitleGroups(newest, new Map()), count)
}

/**
 * The slide for one of the provider's films: TMDB's entry when TMDB knows it and has a backdrop, otherwise the
 * provider's name and cover. Null when there is no picture to show at all.
 */
export function providerSlide(item: VodItem, tmdb: TmdbItem | null): HeroSlide | null {
  if (tmdb?.backdrop) return { ...tmdb, vod: item }
  if (!item.cover) return null
  const { title, year } = splitTitleYear(item.name)
  return {
    id: item.id,
    kind: 'movie',
    title,
    overview: tmdb?.overview ?? '',
    poster: null,
    backdrop: null,
    logo: null,
    year: year ? String(year) : null,
    rating: tmdb?.rating ?? item.rating ?? 0,
    genres: tmdb?.genres ?? [],
    runtime: tmdb?.runtime ?? null,
    vod: item,
    cover: item.cover
  }
}
