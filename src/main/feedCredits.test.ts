import { describe, expect, it } from 'vitest'
import { joinCredits, parseFeedCredits } from './fixtureFeed'

const source = (name: unknown, url: unknown = 'https://kaynak.example'): unknown => ({ name, url })

describe('the sources a feed answer asks to be named with', () => {
  it('reads a name and its https page', () => {
    expect(parseFeedCredits({ credits: [source(' Kaynak ')] })).toEqual([{ name: 'Kaynak', url: expect.stringMatching(/^https:\/\/kaynak\.example/) }])
  })

  it('ignores what is malformed, and an answer without any', () => {
    const wrong = [source('Http', 'http://kaynak.example'), source('Betik', 'javascript:alert(1)'), source('', undefined), source(3), source('a'.repeat(41)), source('İki\nsatır'), null, 'Kaynak']
    expect(parseFeedCredits({ credits: wrong })).toEqual([])
    for (const body of [{}, { credits: null }, { credits: 'Kaynak' }, null, []]) expect(parseFeedCredits(body)).toEqual([])
  })

  it('names each source once over the days, and no more than five', () => {
    const day = (...names: string[]) => parseFeedCredits({ credits: names.map((name) => source(name)) })
    expect(joinCredits([day('A', 'A'), day('A', 'B'), day()]).map(({ name }) => name)).toEqual(['A', 'B'])
    expect(joinCredits([day('A', 'B', 'C', 'D'), day('E', 'F')])).toHaveLength(5)
  })
})
