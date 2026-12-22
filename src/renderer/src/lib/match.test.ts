import { describe, expect, it } from 'vitest'
import { candidateVariants } from './match'

const titles = (name: string): string[] => candidateVariants(name).map((variant) => variant.title)

describe('candidateVariants', () => {
  it('offers each name of a two-name entry, with the year of the whole', () => {
    expect(candidateVariants('Gece Treni - Night Train (2019)').map(({ title, year }) => [title, year])).toEqual([
      ['gece treni night train', 2019],
      ['gece treni', 2019],
      ['night train', 2019]
    ])
  })

  it('never offers the year as a name', () => {
    expect(titles('Night Train - 2019')).toEqual(['night train'])
  })

  it('offers a name that is itself a year', () => {
    expect(titles('1917 (2019)')).toEqual(['1917'])
    expect(titles('(de) 1917 (2019)')).toContain('1917')
  })
})
