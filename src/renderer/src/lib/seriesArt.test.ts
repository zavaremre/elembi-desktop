import { describe, expect, it } from 'vitest'
import { titlePoster } from './seriesArt'

describe('titlePoster', () => {
  it('takes TMDB’s poster first', () => {
    expect(titlePoster('/abc.jpg', 'http://panel.example/cover.jpg')).toBe('https://image.tmdb.org/t/p/w500/abc.jpg')
  })

  it('falls back to the provider’s cover', () => {
    expect(titlePoster(null, 'http://panel.example/cover.jpg')).toBe('http://panel.example/cover.jpg')
    expect(titlePoster(undefined, ' http://panel.example/cover.jpg ')).toBe('http://panel.example/cover.jpg')
  })

  it('is none when neither has a picture, so the card stands on the title’s tone', () => {
    expect(titlePoster(null, null)).toBeNull()
    expect(titlePoster('', '   ')).toBeNull()
  })
})
