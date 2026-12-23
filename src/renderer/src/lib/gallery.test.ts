import { describe, expect, it } from 'vitest'
import { makeT } from '@shared/i18n'
import type { TitlePicture } from '@shared/types'
import { galleryKeyTarget, galleryTiles, notOnPage, pictureName } from './gallery'

const pictures = (scenes: number, posters: number): TitlePicture[] => [
  ...Array.from({ length: scenes }, (_, n) => ({ path: `/s${n + 1}.jpg`, kind: 'scene' as const })),
  ...Array.from({ length: posters }, (_, n) => ({ path: `/p${n + 1}.jpg`, kind: 'poster' as const }))
]

const tiles = (scenes: number, posters: number, onPage: string[] = []): string[] | null => {
  const found = galleryTiles(notOnPage(pictures(scenes, posters), onPage))
  return found && [found.layout, ...found.pictures.map(({ path }) => path)]
}

describe('galleryTiles', () => {
  it('is a poster beside four scenes, none of them one the page already shows', () => {
    expect(tiles(8, 5, ['/s1.jpg', '/s2.jpg'])).toEqual(['poster-and-scenes', '/p1.jpg', '/s3.jpg', '/s4.jpg', '/s5.jpg', '/s6.jpg'])
  })

  it('makes do with one scene, with posters alone, or with scenes alone', () => {
    expect(tiles(4, 5, ['/s1.jpg'])).toEqual(['poster-and-scene', '/p1.jpg', '/s2.jpg'])
    expect(tiles(1, 5, ['/s1.jpg'])).toEqual(['posters', '/p1.jpg', '/p2.jpg', '/p3.jpg'])
    expect(tiles(4, 0)).toEqual(['scenes', '/s1.jpg', '/s2.jpg', '/s3.jpg', '/s4.jpg'])
  })

  it('is no card where too little is left to fill one', () => {
    expect(tiles(1, 1, ['/s1.jpg'])).toBeNull()
    expect(tiles(3, 0)).toBeNull()
    expect(tiles(0, 0)).toBeNull()
  })
})

describe('pictureName', () => {
  it('counts each kind on its own', () => {
    const gallery = pictures(3, 2)
    expect(gallery.map((picture) => pictureName(gallery, picture, makeT('tr')))).toEqual(['Sahne 1', 'Sahne 2', 'Sahne 3', 'Afiş 1', 'Afiş 2'])
  })
})

describe('galleryKeyTarget', () => {
  it('goes round at both ends and jumps to either', () => {
    expect(galleryKeyTarget('ArrowRight', 4, 5)).toBe(0)
    expect(galleryKeyTarget('ArrowLeft', 0, 5)).toBe(4)
    expect(galleryKeyTarget('ArrowRight', 1, 5)).toBe(2)
    expect(galleryKeyTarget('Home', 3, 5)).toBe(0)
    expect(galleryKeyTarget('End', 0, 5)).toBe(4)
    expect(galleryKeyTarget('Enter', 2, 5)).toBeNull()
  })
})
