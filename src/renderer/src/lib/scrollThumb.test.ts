import { describe, expect, it } from 'vitest'
import { MIN_THUMB_PX, scrollForDrag, thumbFor } from './scrollThumb'

const page = { viewport: 900, content: 3600, scrollTop: 0, track: 800 }

describe('thumbFor', () => {
  it('shows nothing when the page fits the window', () => {
    expect(thumbFor({ ...page, content: 900 })).toBeNull()
    expect(thumbFor({ ...page, content: 900.6 })).toBeNull()
  })

  it('tells how long the page is by the thumb and where the viewer is by its place', () => {
    expect(thumbFor(page)).toEqual({ size: 200, offset: 0 })
    expect(thumbFor({ ...page, scrollTop: 1350 })).toEqual({ size: 200, offset: 300 })
    expect(thumbFor({ ...page, scrollTop: 2700 })).toEqual({ size: 200, offset: 600 })
  })

  it('stays big enough to grab on a very long page, and still reaches the end', () => {
    const thumb = thumbFor({ ...page, content: 200_000, scrollTop: 200_000 - 900 })
    expect(thumb?.size).toBe(MIN_THUMB_PX)
    expect(thumb?.offset).toBe(800 - MIN_THUMB_PX)
  })

  it('stays inside its lane while the page bounces past an end', () => {
    expect(thumbFor({ ...page, scrollTop: -80 })?.offset).toBe(0)
    expect(thumbFor({ ...page, scrollTop: 2800 })?.offset).toBe(600)
  })

  it('shows nothing before the page has a size', () => {
    expect(thumbFor({ viewport: 0, content: 0, scrollTop: 0, track: 0 })).toBeNull()
  })
})

describe('scrollForDrag', () => {
  it('moves the page as far as the thumb went along its lane', () => {
    expect(scrollForDrag(300, 200, page)).toBe(1350)
    expect(scrollForDrag(-300, 200, page)).toBe(-1350)
  })

  it('does not move a page whose thumb fills the lane', () => {
    expect(scrollForDrag(10, 800, page)).toBe(0)
  })
})
