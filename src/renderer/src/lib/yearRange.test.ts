import { describe, expect, it } from 'vitest'
import { ALL_YEARS, handleYears, isInYears, isNarrowed, moveYear, plausibleYear, yearBounds, yearRangeText } from './yearRange'

const bounds = { from: 1950, to: 2026 }

describe('plausibleYear', () => {
  it('keeps a year a title can have, next year with it', () => {
    expect(plausibleYear(1888, 2026)).toBe(1888)
    expect(plausibleYear(2027, 2026)).toBe(2027)
  })
  it('drops a number that is no release year', () => {
    expect(plausibleYear(1080, 2026)).toBeNull()
    expect(plausibleYear(2099, 2026)).toBeNull()
    expect(plausibleYear(null, 2026)).toBeNull()
  })
})

describe('yearBounds', () => {
  it('spans the titles whose year is known', () => {
    expect(yearBounds([2008, null, 1994, 2020])).toEqual({ from: 1994, to: 2020 })
  })
  it('is null with nothing to narrow', () => {
    expect(yearBounds([])).toBeNull()
    expect(yearBounds([null, null])).toBeNull()
    expect(yearBounds([2008, 2008])).toBeNull()
  })
})

describe('moveYear', () => {
  it('moves one end and leaves the other open', () => {
    expect(moveYear(ALL_YEARS, 'from', 1994, bounds)).toEqual({ from: 1994, to: null })
    expect(moveYear({ from: 1994, to: null }, 'to', 2008, bounds)).toEqual({ from: 1994, to: 2008 })
  })
  it('stops a handle at the other one', () => {
    expect(moveYear({ from: 1994, to: 2008 }, 'from', 2015, bounds)).toEqual({ from: 2008, to: 2008 })
    expect(moveYear({ from: 1994, to: 2008 }, 'to', 1960, bounds)).toEqual({ from: 1994, to: 1994 })
  })
  it('is no filter again once both handles are back at the ends', () => {
    const range = moveYear(moveYear({ from: 1994, to: 2008 }, 'from', 1950, bounds), 'to', 2026, bounds)
    expect(range).toEqual(ALL_YEARS)
    expect(isNarrowed(range)).toBe(false)
  })
})

describe('handleYears', () => {
  it('puts an open end at the catalogue’s own, wherever that has moved to', () => {
    expect(handleYears({ from: null, to: 2008 }, bounds)).toEqual({ from: 1950, to: 2008 })
    expect(handleYears({ from: null, to: 2008 }, { from: 1931, to: 2027 })).toEqual({ from: 1931, to: 2008 })
  })
  it('keeps the handles on a line that became shorter', () => {
    expect(handleYears({ from: 1950, to: 1960 }, { from: 1990, to: 2020 })).toEqual({ from: 1990, to: 1990 })
  })
})

describe('isInYears', () => {
  it('counts both ends in', () => {
    const range = { from: 1994, to: 2008 }
    expect([1993, 1994, 2008, 2009].map((year) => isInYears(year, range))).toEqual([false, true, true, false])
  })
  it('leaves a title without a year out only once the range is narrowed', () => {
    expect(isInYears(null, ALL_YEARS)).toBe(true)
    expect(isInYears(null, { from: 1994, to: null })).toBe(false)
  })
})

it('writes the years out', () => {
  expect(yearRangeText({ from: 1994, to: 2008 })).toBe('1994–2008')
  expect(yearRangeText({ from: 2008, to: 2008 })).toBe('2008')
})
