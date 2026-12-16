import { describe, expect, it } from 'vitest'
import { splitTitleYear, titleWithoutYear } from './title'

describe('splitTitleYear', () => {
  it('takes the year the provider puts at the end of a name', () => {
    expect(splitTitleYear('Sprite Fright (2021)')).toEqual({ title: 'Sprite Fright', year: 2021 })
    expect(splitTitleYear('Sprite Fright [2021] ')).toEqual({ title: 'Sprite Fright', year: 2021 })
    expect(splitTitleYear('Sprite Fright - 2021')).toEqual({ title: 'Sprite Fright', year: 2021 })
    expect(splitTitleYear('Gorilla, The (1939)')).toEqual({ title: 'Gorilla, The', year: 1939 })
  })

  it('leaves numbers that belong to the title, and a name that is only a year', () => {
    expect(splitTitleYear('Blade Runner 2049')).toEqual({ title: 'Blade Runner 2049', year: null })
    expect(splitTitleYear('1917')).toEqual({ title: '1917', year: null })
    expect(splitTitleYear('(2021)')).toEqual({ title: '(2021)', year: null })
    expect(splitTitleYear('Ocean’s Eleven (2001) 4K')).toEqual({ title: 'Ocean’s Eleven (2001) 4K', year: null })
    expect(titleWithoutYear('Agent 327: Operation Barbershop')).toBe('Agent 327: Operation Barbershop')
  })
})
