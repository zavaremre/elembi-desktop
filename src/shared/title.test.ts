import { describe, expect, it } from 'vitest'
import { cleanReleaseName, displayTitle, nameVariants, parseTitle, sameTitle, splitTitleYear, titleWithoutYear } from './title'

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
    expect(titleWithoutYear('Agent 327: Operation Barbershop')).toBe('Agent 327: Operation Barbershop')
  })
})

describe('parseTitle', () => {
  it('takes the number, the year and the tags off a name', () => {
    expect(parseTitle('069- Gece Treni (2010) 4K TR Dublaj')).toEqual({ tokens: ['gece', 'treni'], title: 'gece treni', year: 2010 })
  })

  it.each([
    ['1917 (2019)', '1917', 2019],
    ['1917 [2019] 4K TR Dublaj', '1917', 2019],
    ['1917 - 2019', '1917', 2019],
    ['1917 2019', '1917', 2019],
    ['1917.2019.1080p', '1917', 2019],
    ['1917 - 1917 (2019)', '1917', 2019],
    ['069-2012 (2009)', '2012', 2009],
    ['1984 (1984)', '1984', 1984]
  ])('reads "%s", a name that is itself a year, as its title and its year', (name, title, year) => {
    expect(parseTitle(name)).toEqual({ tokens: [title], title, year })
  })

  it('gives a number on its own no year: it may be the title', () => {
    expect(parseTitle('1917')).toEqual({ tokens: ['1917'], title: '1917', year: null })
    expect(parseTitle('1899 TR Dublaj')).toEqual({ tokens: ['1899'], title: '1899', year: null })
  })

  it('matches such a film with the name TMDB gives it, and with no other number', () => {
    expect(sameTitle(parseTitle('1917 (2019)'), parseTitle('1917'))).toBe(true)
    expect(sameTitle(parseTitle('1917 (2019)'), parseTitle('2012 (2009)'))).toBe(false)
  })

  it('leaves every other name as it was, and one of tags or a bracketed year alone empty', () => {
    expect(parseTitle('Night Train - 2019')).toEqual({ tokens: ['night', 'train'], title: 'night train', year: 2019 })
    expect(parseTitle('4K TR')).toEqual({ tokens: [], title: '', year: null })
    expect(parseTitle('(2010) 4K')).toEqual({ tokens: [], title: '', year: 2010 })
  })
})

describe('displayTitle', () => {
  it('reads dots and underscores as spaces', () => {
    expect(displayTitle('A.day.at.the.pool.with.mom.and.Grace')).toEqual({
      title: 'A day at the pool with mom and Grace',
      year: null
    })
    expect(displayTitle('40-year-old.mom.Lily.and.the.neighbour')).toEqual({
      title: '40-year-old mom Lily and the neighbour',
      year: null
    })
    expect(displayTitle('The_Long__Way_Home').title).toBe('The Long Way Home')
  })

  it('drops release detail and keeps the year before it', () => {
    expect(displayTitle('Night.Train.2019.1080p.WEB-DL.x264-YIFY')).toEqual({ title: 'Night Train', year: 2019 })
    expect(displayTitle('Blade.Runner.2049.2017.2160p.BluRay.x265')).toEqual({ title: 'Blade Runner 2049', year: 2017 })
    expect(displayTitle('Quiet Harbour 720p HDRip')).toEqual({ title: 'Quiet Harbour', year: null })
    expect(displayTitle('Lost.Shore.S01E02.720p.HDTV')).toEqual({ title: 'Lost Shore', year: null })
  })

  it('takes a year in brackets and brackets of tags away', () => {
    expect(displayTitle('Sessiz Ev (2019) [TR]')).toEqual({ title: 'Sessiz Ev', year: 2019 })
    expect(displayTitle('[TR] Kuzey Rüzgarı')).toEqual({ title: 'Kuzey Rüzgarı', year: null })
    expect(displayTitle('Ocean’s Eleven (2001) 4K')).toEqual({ title: 'Ocean’s Eleven', year: 2001 })
    expect(displayTitle('Yol Hikayesi TR Dublaj')).toEqual({ title: 'Yol Hikayesi', year: null })
    expect(displayTitle('Away TR-EN-DE')).toEqual({ title: 'Away', year: null })
  })

  it('collapses repeated separators', () => {
    expect(displayTitle('Kara  Liste -- - Sezon')).toEqual({ title: 'Kara Liste - Sezon', year: null })
    expect(displayTitle('  - Yalnız Kurt -  ')).toEqual({ title: 'Yalnız Kurt', year: null })
  })

  it('leaves names that are already clean, acronyms and titles with a word like a tag', () => {
    expect(displayTitle('Spider-Man: No Way Home')).toEqual({ title: 'Spider-Man: No Way Home', year: null })
    expect(displayTitle('S.W.A.T.')).toEqual({ title: 'S.W.A.T.', year: null })
    expect(displayTitle('Mr. Robot')).toEqual({ title: 'Mr. Robot', year: null })
    expect(displayTitle("Charlotte's Web")).toEqual({ title: "Charlotte's Web", year: null })
    expect(displayTitle('The Blacklist ( Kara Liste )')).toEqual({ title: 'The Blacklist ( Kara Liste )', year: null })
    expect(displayTitle('S.W.A.T.2017.S01E01.1080p')).toEqual({ title: 'S.W.A.T.', year: 2017 })
  })
})

describe('cleanReleaseName', () => {
  it('takes release detail out wherever it stands', () => {
    expect(cleanReleaseName('Show.S01E01.Pilot.1080p.WEB-DL.x264-GRP')).toBe('Show Pilot')
    expect(cleanReleaseName('Name [1080p] - TR')).toBe('Name')
    expect(cleanReleaseName('S.W.A.T. 2x03')).toBe('S.W.A.T. 2x03')
  })
})

/* Same cases as elembi-mobile packages/core title.test.ts, plus the desktop's provider shape. */
describe('nameVariants', () => {
  it('splits a bilingual entry and cuts each side before the year', () => {
    expect(nameVariants('013-Yolculuk - Wayfarer (2010) [Tr-En] 1 --13')).toEqual(['013-Yolculuk', 'Wayfarer'])
  })

  it('splits a name with the other one bracketed, or set after a one-sided dash', () => {
    expect(nameVariants('The Greylist ( Gri Liste )')).toEqual(['The Greylist', 'Gri Liste'])
    expect(nameVariants('Open Field (Kendini Göğe Bırak)')).toEqual(['Open Field', 'Kendini Göğe Bırak'])
    expect(nameVariants('Neighbours -Yakın Komşular (1994)')).toEqual(['Neighbours', 'Yakın Komşular'])
  })

  it('reads the local name and the original one of "Local (Original) (Year)"', () => {
    expect(nameVariants('Gümüşün Sesi (Voice of the Silver) (2026)')).toEqual(['Gümüşün Sesi', 'Voice of the Silver'])
    expect(nameVariants('Firar 2: İzmir (Breakout 2)')).toEqual(['Firar 2: İzmir', 'Breakout 2'])
  })

  it('cuts a language mark after the year off a single name', () => {
    expect(nameVariants('Glasmond (2022) DE')).toEqual(['Glasmond'])
    expect(nameVariants('The Paper Harbour (2022) - DE')).toEqual(['The Paper Harbour'])
    expect(nameVariants('Nightwell (2022) TR-EN-DE-PL')).toEqual(['Nightwell'])
  })

  it('tries a name without the language mark before it', () => {
    expect(nameVariants('(de) Tidewalker (2018)')).toEqual(['Tidewalker'])
    expect(nameVariants('(De) Oliver Quill 1 (2001)')).toEqual(['Oliver Quill 1'])
    expect(nameVariants('(de) Velvet Comet')).toEqual(['Velvet Comet'])
    expect(nameVariants('(500) Days of Summer (2009)')).toEqual([])
  })

  it('never takes the year for a second name, and keeps a name that is a year', () => {
    expect(nameVariants('Night Train - 2019')).toEqual(['Night Train'])
    expect(nameVariants('1917 (2019) DE')).toEqual(['1917'])
    expect(nameVariants('(de) 1917 (2019)')).toEqual(['1917'])
    expect(nameVariants('1917 (2019)')).toEqual([])
  })

  it('leaves single names and hyphenated words alone', () => {
    expect(nameVariants('Iron-Fox: No Way Back (2021)')).toEqual([])
    expect(nameVariants('Inception (2010)')).toEqual([])
  })
})
