import { describe, expect, it } from 'vitest'
import { hasNumberColumn, hasStillColumn, lineText } from './episodeLine'

const named = (...names: (string | null)[]): { name: string | null }[] => names.map((name) => ({ name }))

describe('the numbers of a season', () => {
  it('have a column when most episodes have a name', () => {
    expect(hasNumberColumn(named(null, 'Please Remain Calm', 'Open Wide, O Earth'))).toBe(true)
    expect(hasNumberColumn(named('Pilot', null))).toBe(true)
  })

  it('stand in the row itself when hardly any has one', () => {
    expect(hasNumberColumn(named(null, null))).toBe(false)
    expect(hasNumberColumn(named(null, null, '26.Bölüm (Sezon Finali)'))).toBe(false)
  })

  it('are said once in a row, wherever they stand', () => {
    expect(lineText({ number: 3, name: 'Pilot' }, true, '3. Bölüm')).toBe('Pilot')
    expect(lineText({ number: 3, name: null }, false, '3. Bölüm')).toBe('3. Bölüm')
    expect(lineText({ number: 26, name: '26.Bölüm (Sezon Finali)' }, false, '26. Bölüm')).toBe('26.Bölüm (Sezon Finali)')
    expect(lineText({ number: 26, name: 'Sezon Finali' }, false, '26. Bölüm')).toBe('26. Bölüm · Sezon Finali')
  })
})

describe('the pictures of a season', () => {
  it('have a column when any episode has one, and while they are looked up', () => {
    expect(hasStillColumn([{ still: null }, { still: '/a.jpg' }])).toBe(true)
    expect(hasStillColumn([{ still: undefined }, { still: undefined }])).toBe(true)
  })

  it('leave no empty frames in a season without any', () => {
    expect(hasStillColumn([{ still: null }, { still: null }])).toBe(false)
    expect(hasStillColumn([])).toBe(false)
  })
})
