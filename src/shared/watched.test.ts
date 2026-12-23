import { describe, expect, it } from 'vitest'
import { isWatchedMark } from './watched'

describe('isWatchedMark', () => {
  const mark = { key: 'vod:1', kind: 'vod', id: 1, title: 'Film', image: null, duration: 5400 }

  it('takes a title’s mark', () => {
    expect(isWatchedMark(mark)).toBe(true)
    expect(isWatchedMark({ ...mark, image: undefined, adult: true })).toBe(true)
  })

  it('refuses anything else the window might send', () => {
    for (const bad of [null, 'vod:1', {}, { ...mark, kind: 'live' }, { ...mark, id: 1.5 }, { ...mark, duration: 0 }, { ...mark, duration: Infinity }, { ...mark, image: 3 }]) {
      expect(isWatchedMark(bad)).toBe(false)
    }
  })
})
