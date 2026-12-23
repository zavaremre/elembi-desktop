import { describe, expect, it } from 'vitest'
import { railLines } from './railLines'

/* "3+5 | 8": places of each line. */
const said = (counts: readonly number[], slots = 8): string =>
  railLines(counts, slots)
    .map((line) => line.map((place) => place.slots).join('+'))
    .join(' | ')

describe('railLines', () => {
  it('stands a few titles beside the next rail, which takes the rest of the line', () => {
    expect(said([3, 12])).toBe('3+5')
    expect(said([1, 12])).toBe('2+6')
    expect(said([2, 3, 12])).toBe('2+3+3')
  })

  it('gives a long rail a line of its own', () => {
    expect(said([20])).toBe('8')
    expect(said([20, 3, 12])).toBe('8 | 3+5')
  })

  it('narrows the rail before rather than leave a place or two blank', () => {
    expect(said([6, 12])).toBe('5+3')
    expect(said([7, 12])).toBe('5+3')
    expect(said([4, 12], 6)).toBe('3+3')
  })

  it('stands the last few titles beside the line over them', () => {
    expect(said([20, 2])).toBe('6+2')
    expect(said([20, 1])).toBe('6+2')
    expect(said([20, 6])).toBe('8 | 6')
  })

  it('stretches a single title over what is left', () => {
    expect(said([3, 1])).toBe('3+5')
    expect(said([1])).toBe('8')
  })

  it('has no lines without rails', () => {
    expect(railLines([], 8)).toEqual([])
  })

  it('draws every rail once and in order, never wider than the page or than its titles', () => {
    const counts = [1, 2, 3, 4, 5, 6, 7, 8, 12, 20]
    for (const slots of [6, 7, 8, 9]) {
      for (const a of counts) {
        for (const b of counts) {
          for (const c of counts) {
            const all = [a, b, c]
            const lines = railLines(all, slots)
            const of = `${all.join()} in ${slots}`
            expect(lines.flat().map((place) => place.at), of).toEqual([0, 1, 2])
            for (const line of lines) expect(line.reduce((sum, place) => sum + place.slots, 0), of).toBeLessThanOrEqual(slots)
            for (const place of lines.flat()) {
              const titles = all[place.at]
              expect(place.slots, of).toBeGreaterThanOrEqual(Math.min(titles === 1 ? 2 : titles, 3))
              if (titles > 1) expect(place.slots, of).toBeLessThanOrEqual(titles)
            }
          }
        }
      }
    }
  })
})
