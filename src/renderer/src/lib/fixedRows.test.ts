import { describe, expect, it } from 'vitest'
import { rowsInView, scrollToCentre, scrollToShow } from './fixedRows'

const list = { rowHeight: 76, height: 760, count: 1000 }

describe('rowsInView', () => {
  it('counts the rows that show, a half-shown one too', () => {
    expect(rowsInView({ ...list, scrollTop: 0 })).toEqual([0, 10])
    expect(rowsInView({ ...list, scrollTop: 76 * 500 })).toEqual([500, 510])
    expect(rowsInView({ ...list, scrollTop: 40 })).toEqual([0, 11])
  })

  it('draws a few more on each side, within the list', () => {
    expect(rowsInView({ ...list, scrollTop: 0 }, 6)).toEqual([0, 16])
    expect(rowsInView({ ...list, scrollTop: 76 * 500 }, 6)).toEqual([494, 516])
    expect(rowsInView({ ...list, scrollTop: 76 * 990 }, 6)).toEqual([984, 1000])
  })

  it('stays within a short, an empty and a not yet measured list', () => {
    expect(rowsInView({ ...list, count: 3, scrollTop: 0 }, 6)).toEqual([0, 3])
    expect(rowsInView({ ...list, count: 0, scrollTop: 0 }, 6)).toEqual([0, 0])
    expect(rowsInView({ ...list, height: 0, scrollTop: 0 })).toEqual([0, 0])
  })

  it('holds through a rubber-band scroll and a list that became shorter than its scroll', () => {
    expect(rowsInView({ ...list, scrollTop: -120 })).toEqual([0, 10])
    expect(rowsInView({ ...list, count: 5, scrollTop: 76 * 500 })).toEqual([5, 5])
  })
})

describe('scrollToShow', () => {
  it('leaves the list still while the row shows', () => {
    expect(scrollToShow(3, { ...list, scrollTop: 0 })).toBe(0)
    expect(scrollToShow(9, { ...list, scrollTop: 0 })).toBe(0)
  })

  it('moves just far enough for a row past either edge', () => {
    expect(scrollToShow(10, { ...list, scrollTop: 0 })).toBe(76)
    expect(scrollToShow(4, { ...list, scrollTop: 760 })).toBe(304)
  })
})

describe('scrollToCentre', () => {
  it('puts a row in the middle and stops at the ends', () => {
    expect(scrollToCentre(500, list)).toBe(500 * 76 - 342)
    expect(scrollToCentre(0, list)).toBe(0)
    expect(scrollToCentre(999, list)).toBe(1000 * 76 - 760)
    expect(scrollToCentre(2, { ...list, count: 4 })).toBe(0)
  })
})
