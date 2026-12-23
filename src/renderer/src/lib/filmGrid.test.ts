import { describe, expect, it } from 'vitest'
import { sideColumn, type SideCard } from './filmGrid'

const side = (...cards: SideCard[]): SideCard[] => sideColumn(new Set(cards))

describe('sideColumn', () => {
  it('stands the trailer over the film to watch first, and that over the copies', () => {
    expect(side('versions', 'series', 'still', 'trailer')).toEqual(['trailer', 'series', 'versions'])
    expect(side('versions', 'still', 'trailer')).toEqual(['trailer', 'versions'])
    expect(side('series', 'still', 'trailer')).toEqual(['trailer', 'series'])
  })

  it('keeps a missing trailer’s place with a picture, unless the series’ film is one', () => {
    expect(side('still', 'versions')).toEqual(['still', 'versions'])
    expect(side('still')).toEqual(['still'])
    expect(side('still', 'series', 'versions')).toEqual(['series', 'versions'])
  })

  it('stands the gallery under a picture that would have the column alone, the director where there is none', () => {
    expect(side('gallery', 'maker', 'still', 'trailer')).toEqual(['trailer', 'gallery'])
    expect(side('maker', 'still', 'trailer')).toEqual(['trailer', 'maker'])
    expect(side('gallery', 'maker', 'still')).toEqual(['still', 'gallery'])
    expect(side('gallery', 'maker', 'series', 'still')).toEqual(['series', 'gallery'])
  })

  it('leaves both out where the column is full, and where there is no picture to stand under', () => {
    expect(side('gallery', 'maker', 'versions', 'still', 'trailer')).toEqual(['trailer', 'versions'])
    expect(side('gallery', 'maker', 'series', 'still', 'trailer')).toEqual(['trailer', 'series'])
    expect(side('maker', 'versions')).toEqual(['versions'])
    expect(side('maker')).toEqual([])
  })

  it('is empty for a film nothing is known of', () => {
    expect(side()).toEqual([])
  })
})
