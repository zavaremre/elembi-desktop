import { describe, expect, it } from 'vitest'
import { episodeRowSize } from './episodeRows'

describe('episodeRowSize', () => {
  it('keeps the still 16:9 at every window width', () => {
    for (const unit of [0.6, 0.65, 0.7, 0.75]) {
      const { stillWidth, stillHeight } = episodeRowSize(unit)
      expect(Math.abs(stillHeight - (stillWidth * 9) / 16)).toBeLessThanOrEqual(0.5)
    }
  })

  it('stays readable in a small window and stops growing at 1440', () => {
    // 1100 px and below: the unit's floor.
    expect(episodeRowSize(0.6)).toEqual({ stillWidth: 200, stillHeight: 113, pad: 10, height: 133, slot: 139 })
    // 1344 px.
    expect(episodeRowSize(0.7)).toEqual({ stillWidth: 224, stillHeight: 126, pad: 11, height: 148, slot: 154 })
    // 1440 px and wider.
    expect(episodeRowSize(0.75)).toEqual({ stillWidth: 240, stillHeight: 135, pad: 12, height: 159, slot: 165 })
  })

  it('gives every row the same height, so the list can be drawn a window at a time', () => {
    const { height, slot, stillHeight, pad } = episodeRowSize(0.72)
    expect(height).toBe(stillHeight + 2 * pad)
    expect(slot).toBeGreaterThan(height)
  })
})
