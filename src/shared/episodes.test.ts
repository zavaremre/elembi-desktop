import { describe, expect, it } from 'vitest'
import { episodeName, isGenericEpisodeTitle } from './episodes'

/* The same cases as elembi-mobile packages/core episodes.test.ts. */
describe('isGenericEpisodeTitle', () => {
  it('takes a title that only repeats the number for no title', () => {
    for (const title of ['1. Bölüm', 'Bölüm 1', 'BÖLÜM 12', 'Episode 1', 'Ep. 3', 'E01', 'S01E01', 'S1 E1', '1x03', '3']) {
      expect(isGenericEpisodeTitle(title)).toBe(true)
    }
    expect(isGenericEpisodeTitle('1. Sezon 2. Bölüm')).toBe(true)
    expect(isGenericEpisodeTitle('Season 2 Episode 4')).toBe(true)
  })

  it('looks past the series name before the code', () => {
    expect(isGenericEpisodeTitle('Kuruluş Osman S05E03', 'Kuruluş Osman')).toBe(true)
    expect(isGenericEpisodeTitle('Kurulus Osman - 3. Bölüm', 'Kuruluş Osman')).toBe(true)
    expect(isGenericEpisodeTitle('Kuruluş Osman (2019) S05E03', 'Kuruluş Osman')).toBe(true)
    expect(isGenericEpisodeTitle('Osman Bey Geliyor', 'Kuruluş Osman')).toBe(false)
  })

  it('keeps a real title', () => {
    expect(isGenericEpisodeTitle('Pilot')).toBe(false)
    expect(isGenericEpisodeTitle('Bölüm 1: Başlangıç')).toBe(false)
    expect(isGenericEpisodeTitle('The Long Night')).toBe(false)
    expect(isGenericEpisodeTitle('Kuruluş Osman S05E03')).toBe(false)
  })
})

describe('episodeName', () => {
  it('prefers TMDB, then the panel, and gives none when both only repeat the number', () => {
    expect(episodeName({ title: '1. Bölüm' }, 'Pilot')).toBe('Pilot')
    expect(episodeName({ title: 'Winter Is Coming' }, null)).toBe('Winter Is Coming')
    expect(episodeName({ title: 'Winter Is Coming' }, 'Episode 1')).toBe('Winter Is Coming')
    expect(episodeName({ title: '1. Bölüm' }, 'Bölüm 1')).toBeNull()
    expect(episodeName({ title: '' }, undefined)).toBeNull()
  })

  it('reads a release name and falls back when it is only the series and a number', () => {
    const series = 'Coastal Kitchens of the Black Sea'
    expect(episodeName({ title: 'Coastal.Kitchens.of.the.Black.Sea.S01.1080p.WEB-DL S01E01' }, null, series)).toBeNull()
    expect(episodeName({ title: 'Coastal.Kitchens.of.the.Black.Sea.S01.1080p.WEB-DL S01E01' }, 'Trabzon', series)).toBe('Trabzon')
    expect(episodeName({ title: 'Breaking.Bad.S01E01.Pilot.720p.WEB-DL.x264' }, null, 'Breaking Bad')).toBe('Pilot')
    expect(episodeName({ title: "Breaking Bad - S01E02 - Cat's in the Bag [1080p]" }, null, 'Breaking Bad')).toBe("Cat's in the Bag")
    expect(episodeName({ title: 'The.Office.S02E01.The.Dundies.TR.Dublaj' }, null, 'The Office (2005)')).toBe('The Dundies')
    expect(episodeName({ title: 'Episode 3 1080p' }, null, 'Dark')).toBeNull()
    expect(episodeName({ title: 'Kuruluş Osman S05E03 HD' }, null, 'Kuruluş Osman')).toBeNull()
  })

  it('keeps a plain name as it is', () => {
    expect(episodeName({ title: 'Ozymandias' }, null, 'Breaking Bad')).toBe('Ozymandias')
    expect(episodeName({ title: 'S.W.A.T. Gece Baskını' }, null, 'Ekip')).toBe('S.W.A.T. Gece Baskını')
    expect(episodeName({ title: 'Breaking Bad' }, null, 'Breaking Bad')).toBeNull()
  })

  it('takes a panel title of the series name and its code for none (the fake panel’s "Simpsonlar S01E01")', () => {
    expect(episodeName({ title: 'Simpsonlar S01E01' }, null, 'Simpsonlar (1989)')).toBeNull()
    expect(episodeName({ title: 'Simpsonlar S01E01' }, 'Simpsons Roasting on an Open Fire', 'Simpsonlar (1989)')).toBe('Simpsons Roasting on an Open Fire')
  })
})
