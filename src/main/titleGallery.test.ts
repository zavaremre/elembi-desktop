import { describe, expect, it } from 'vitest'
import { titleGallery, type GallerySource } from './titleGallery'

const art = (path: string, language: string | null): { file_path: string; iso_639_1: string | null } => ({ file_path: path, iso_639_1: language })

const gallery = (source: Partial<GallerySource>, language = 'tr-TR'): string[] =>
  titleGallery({ backdrop: null, poster: null, backdrops: [], posters: [], ...source }, language).map(({ kind, path }) => `${kind} ${path}`)

describe('titleGallery', () => {
  it('has the scenes without words first, the posters in the interface’s language first', () => {
    const source = {
      backdrops: [art('/b-en.jpg', 'en'), art('/b1.jpg', null), art('/b-tr.jpg', 'tr'), art('/b2.jpg', null)],
      posters: [art('/p-en.jpg', 'en'), art('/p-none.jpg', null), art('/p-tr.jpg', 'tr')]
    }
    expect(gallery(source)).toEqual([
      'scene /b1.jpg', 'scene /b2.jpg', 'scene /b-tr.jpg', 'scene /b-en.jpg',
      'poster /p-tr.jpg', 'poster /p-en.jpg', 'poster /p-none.jpg'
    ])
    expect(gallery(source, 'en-US').filter((picture) => picture.startsWith('poster'))).toEqual(['poster /p-en.jpg', 'poster /p-tr.jpg', 'poster /p-none.jpg'])
  })

  it('opens with the page’s own two, once each, also where TMDB left them out of the lists', () => {
    expect(gallery({ backdrop: '/b2.jpg', poster: '/own.jpg', backdrops: [art('/b1.jpg', null), art('/b2.jpg', null)] })).toEqual([
      'scene /b2.jpg', 'scene /b1.jpg', 'poster /own.jpg'
    ])
  })

  it('is empty for a title without a picture, and ends at thirty of a kind', () => {
    expect(gallery({})).toEqual([])
    const many = Array.from({ length: 50 }, (_, n) => art(`/${n}.jpg`, null))
    expect(gallery({ backdrops: many })).toHaveLength(30)
  })
})
