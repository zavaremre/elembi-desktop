import { describe, expect, it } from 'vitest'
import { episodeStill, titlePoster } from './seriesArt'

describe('titlePoster', () => {
  it('takes TMDB’s poster first', () => {
    expect(titlePoster('/abc.jpg', 'http://panel.example/cover.jpg')).toBe('https://image.tmdb.org/t/p/w500/abc.jpg')
  })

  it('falls back to the provider’s cover', () => {
    expect(titlePoster(null, 'http://panel.example/cover.jpg')).toBe('http://panel.example/cover.jpg')
    expect(titlePoster(undefined, ' http://panel.example/cover.jpg ')).toBe('http://panel.example/cover.jpg')
  })

  it('is none when neither has a picture, so the typographic poster stands in', () => {
    expect(titlePoster(null, null)).toBeNull()
    expect(titlePoster('', '   ')).toBeNull()
  })
})

describe('episodeStill', () => {
  it('takes TMDB’s still first, at the size the player asks for too', () => {
    expect(episodeStill('/still.jpg', 'http://panel.example/e1.jpg')).toBe('https://image.tmdb.org/t/p/w780/still.jpg')
  })

  it('falls back to the panel’s picture of the episode', () => {
    expect(episodeStill(null, 'http://panel.example/e1.jpg')).toBe('http://panel.example/e1.jpg')
  })

  it('is none when neither has one, so the row draws its typographic still', () => {
    expect(episodeStill(undefined, '')).toBeNull()
    expect(episodeStill(null, null)).toBeNull()
  })
})
