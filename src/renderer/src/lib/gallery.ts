import type { Translate } from '@shared/i18n'
import type { TitlePicture } from '@shared/types'
import { backdrop, poster, posterSet, wideSet } from './img'

/** How a title's gallery card is filled; drawn in index.css (`.gallery-tiles`). */
export type GalleryLayout = 'poster-and-scenes' | 'poster-and-scene' | 'posters' | 'scenes'

export interface GalleryTiles {
  layout: GalleryLayout
  pictures: TitlePicture[]
}

const SCENE_TILES = 4
const POSTER_TILES = 3

export const ofKind = (gallery: readonly TitlePicture[], kind: TitlePicture['kind']): TitlePicture[] =>
  gallery.filter((picture) => picture.kind === kind)

/** Whatever of it the page does not show beside the gallery already. */
export const notOnPage = (gallery: readonly TitlePicture[], onPage: readonly (string | null)[]): TitlePicture[] =>
  gallery.filter(({ path }) => !onPage.includes(path))

/** The few pictures a title's gallery card shows; null where they do not fill a card. */
export function galleryTiles(pictures: readonly TitlePicture[]): GalleryTiles | null {
  const scenes = ofKind(pictures, 'scene')
  const posters = ofKind(pictures, 'poster')
  const hasAllScenes = scenes.length >= SCENE_TILES
  if (posters.length === 0) return hasAllScenes ? { layout: 'scenes', pictures: scenes.slice(0, SCENE_TILES) } : null
  if (hasAllScenes) return { layout: 'poster-and-scenes', pictures: [posters[0], ...scenes.slice(0, SCENE_TILES)] }
  if (scenes.length > 0) return { layout: 'poster-and-scene', pictures: [posters[0], scenes[0]] }
  return posters.length >= POSTER_TILES ? { layout: 'posters', pictures: posters.slice(0, POSTER_TILES) } : null
}

/** "Sahne 3": TMDB has no words for a picture, so its place among its kind names it. */
export function pictureName(gallery: readonly TitlePicture[], picture: TitlePicture, t: Translate): string {
  const n = ofKind(gallery, picture.kind).findIndex(({ path }) => path === picture.path) + 1
  return t(picture.kind === 'scene' ? 'gallery.scene' : 'gallery.poster', { n })
}

/** Which picture a key leads to, round from the last to the first; null for a key that is not the gallery's. */
export function galleryKeyTarget(key: string, at: number, count: number): number | null {
  switch (key) {
    case 'ArrowRight':
      return (at + 1) % count
    case 'ArrowLeft':
      return (at - 1 + count) % count
    case 'Home':
      return 0
    case 'End':
      return count - 1
    default:
      return null
  }
}

/** The picture's small file: a tile of the card, or one of the strip under a large picture. */
export function smallPicture({ kind, path }: TitlePicture, use: 'tile' | 'thumb'): string | null {
  if (kind === 'scene') return backdrop(path, use === 'tile' ? 'w780' : 'w300')
  return poster(path, use === 'tile' ? 'w500' : 'w185')
}

/** The picture as large as the window lets it be (`.gallery-picture`); `sizes` says how wide that is. */
export function largePicture({ kind, path }: TitlePicture): { src: string; srcSet: string; sizes: string } {
  return kind === 'scene' ? { ...wideSet(path), sizes: 'min(86vw, 138vh)' } : { ...posterSet(path), sizes: 'min(86vw, 52vh)' }
}
