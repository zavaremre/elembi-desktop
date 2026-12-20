import { describe, expect, it } from 'vitest'

import { chipEdges, chipKeyTarget, stepTarget, wheelPixels, wheelToRow } from './chipScroll'

describe('the chips row', () => {
  it('knows whether its chips overflow and which ends there is more beyond', () => {
    expect(chipEdges(0, 800, 800)).toEqual({ overflowing: false, atStart: true, atEnd: true })
    expect(chipEdges(0, 800, 801.5)).toEqual({ overflowing: false, atStart: true, atEnd: true })
    expect(chipEdges(0, 800, 1200)).toEqual({ overflowing: true, atStart: true, atEnd: false })
    expect(chipEdges(200, 800, 1200)).toEqual({ overflowing: true, atStart: false, atEnd: false })
    // A fractional width still rests at the end.
    expect(chipEdges(399.4, 800, 1200)).toEqual({ overflowing: true, atStart: false, atEnd: true })
  })

  it('turns a vertical wheel sideways while the row can move that way, and leaves the rest to the page', () => {
    const middle = chipEdges(200, 800, 1200)
    expect(wheelToRow(0, 40, middle)).toBe(40)
    expect(wheelToRow(0, -40, middle)).toBe(-40)
    // At an end the page scrolls on.
    expect(wheelToRow(0, -40, chipEdges(0, 800, 1200))).toBeNull()
    expect(wheelToRow(0, 40, chipEdges(400, 800, 1200))).toBeNull()
    // A trackpad's sideways swipe scrolls the row by itself; a row that fits takes nothing.
    expect(wheelToRow(30, 4, middle)).toBeNull()
    expect(wheelToRow(0, 40, chipEdges(0, 800, 800))).toBeNull()
  })

  it('reads a wheel that counts in lines or pages as px', () => {
    expect(wheelPixels(3, 0, 800)).toBe(3)
    expect(wheelPixels(3, 1, 800)).toBe(48)
    expect(wheelPixels(1, 2, 800)).toBe(800)
  })

  it('moves most of a visible width per arrow, never past either end', () => {
    expect(stepTarget(0, 800, 2000, 1)).toBe(640)
    expect(stepTarget(1000, 800, 2000, 1)).toBe(1200)
    expect(stepTarget(500, 800, 2000, -1)).toBe(0)
  })

  it('steps the focus with the arrow keys and jumps with Home and End', () => {
    expect(chipKeyTarget('ArrowRight', 2, 6)).toBe(3)
    expect(chipKeyTarget('ArrowRight', 5, 6)).toBe(5)
    expect(chipKeyTarget('ArrowLeft', 0, 6)).toBe(0)
    expect(chipKeyTarget('Home', 4, 6)).toBe(0)
    expect(chipKeyTarget('End', 1, 6)).toBe(5)
    expect(chipKeyTarget('Enter', 1, 6)).toBeNull()
    expect(chipKeyTarget('ArrowRight', 0, 0)).toBeNull()
  })
})
