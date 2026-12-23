import { describe, expect, it } from 'vitest'
import { castLayout } from './castLayout'

const MANY = 40

describe('castLayout', () => {
  it('shows ten of them, two across beside the other titles and five across alone', () => {
    expect(castLayout(5, MANY)).toEqual({ columns: 2, people: 10 })
    expect(castLayout(12, MANY)).toEqual({ columns: 5, people: 10 })
  })

  it('stands a small cast in one column rather than over a hole', () => {
    expect(castLayout(5, 6)).toEqual({ columns: 2, people: 6 })
    expect(castLayout(5, 5)).toEqual({ columns: 1, people: 5 })
    expect(castLayout(5, 1)).toEqual({ columns: 1, people: 1 })
  })

  it('spreads a small cast over the whole row when nothing stands beside it', () => {
    expect(castLayout(12, 3)).toEqual({ columns: 3, people: 3 })
    expect(castLayout(12, 7)).toEqual({ columns: 5, people: 7 })
  })
})
