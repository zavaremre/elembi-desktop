import { describe, expect, it } from 'vitest'
import { backdropSet, logoSet, posterSet } from './img'

describe('backdropSet', () => {
  it('offers w1280 and the original file, so a wide card on a 2x screen is never stretched', () => {
    expect(backdropSet('/a.jpg')).toEqual({
      src: 'https://image.tmdb.org/t/p/original/a.jpg',
      srcSet: 'https://image.tmdb.org/t/p/w1280/a.jpg 1280w, https://image.tmdb.org/t/p/original/a.jpg 3840w'
    })
  })

  it('gives nothing without a path', () => {
    expect(backdropSet(null)).toBeNull()
    expect(backdropSet('')).toBeNull()
  })
})

describe('posterSet', () => {
  it('offers w780 and the original file, for a poster as high as the window', () => {
    expect(posterSet('/p.jpg')).toEqual({
      src: 'https://image.tmdb.org/t/p/original/p.jpg',
      srcSet: 'https://image.tmdb.org/t/p/w780/p.jpg 780w, https://image.tmdb.org/t/p/original/p.jpg 2000w'
    })
  })
})

describe('logoSet', () => {
  const ONE_FILE = {
    src: 'https://image.tmdb.org/t/p/w500/l.png',
    srcSet: 'https://image.tmdb.org/t/p/w500/l.png 1x, https://image.tmdb.org/t/p/w1280/l.png 2x'
  }

  it('offers w500, and w1280 for a sharper screen', () => {
    expect(logoSet('/l.png')).toEqual(ONE_FILE)
  })

  it('asks for a vector logo as the picture TMDB makes of it', () => {
    expect(logoSet('/l.svg')).toEqual(ONE_FILE)
  })

  it('gives nothing without a path', () => {
    expect(logoSet(undefined)).toBeNull()
  })
})
