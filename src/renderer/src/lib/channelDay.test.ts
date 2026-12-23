import { describe, expect, it } from 'vitest'
import type { EpgEntry } from '@shared/types'
import { hasMoreAhead, isEvening, programmesAhead } from './channelDay'

const at = (day: number, hour: number, minute = 0): number => new Date(2027, 0, day, hour, minute).getTime()
const programme = (title: string, start: number, minutes = 60): EpgEntry => ({ title, description: '', start, stop: start + minutes * 60_000 })
const titles = (parts: ReturnType<typeof programmesAhead>): string[][] => parts.map((part) => part.programmes.map((item) => item.title))

const NOW = at(10, 20, 30)
const DAY = [
  programme('Biten', at(10, 19)),
  programme('Şimdi', at(10, 20)),
  programme('21', at(10, 21)),
  programme('22', at(10, 22)),
  programme('23', at(10, 23)),
  programme('00', at(11, 0)),
  programme('01', at(11, 1)),
  programme('02', at(11, 2)),
  programme('Öbür gün', at(12, 1))
]

describe('programmesAhead', () => {
  it('shows the next five, split where the day changes', () => {
    expect(titles(programmesAhead(DAY, NOW, false))).toEqual([['21', '22', '23'], ['00', '01']])
  })

  it('shows everything through tomorrow once asked, and nothing past it', () => {
    expect(titles(programmesAhead(DAY, NOW, true))).toEqual([['21', '22', '23'], ['00', '01', '02']])
  })

  it('makes no part for a day with nothing left', () => {
    expect(titles(programmesAhead(DAY.slice(0, 3), NOW, true))).toEqual([['21']])
    expect(programmesAhead([], NOW, true)).toEqual([])
  })

  it('knows when there is more than it shows', () => {
    expect(hasMoreAhead(DAY, NOW)).toBe(true)
    expect(hasMoreAhead(DAY.slice(0, 7), NOW)).toBe(false)
  })
})

describe('isEvening', () => {
  it('calls the evening and the small hours tonight', () => {
    expect([at(10, 17, 59), at(10, 18), at(10, 23, 59), at(11, 4, 59), at(11, 5)].map(isEvening)).toEqual([false, true, true, true, false])
  })
})
