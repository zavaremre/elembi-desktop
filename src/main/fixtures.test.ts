import { describe, expect, it } from 'vitest'

import { asReplayTitle, detectSport, fillCountries, parseFixture } from './fixtures'

/* Ported from the mobile app's sport.test.ts and fixtures.test.ts, so both apps read a guide the same way. */

describe('detectSport', () => {
  it('reads the competition in the description', () => {
    expect(detectSport('Dubai Basket - Partizan', 'Euroleague')).toBe('basketball')
    expect(detectSport('Miami Heat - Philadelphia 76ers', 'Nba')).toBe('basketball')
    expect(detectSport('Real Madrid - Joventut', 'İspanya Basketbol Ligi')).toBe('basketball')
    expect(detectSport('Persib Bandung - Seul', 'Asya Şampiyonlar Ligi 2')).toBe('football')
  })

  it('tells volleyball from football in a champions league', () => {
    expect(detectSport('Vakıfbank - Asterix Avo B.', 'CEV Kadınlar Şampiyonlar Ligi maçında Vakıfbank ve Asterix')).toBe('volleyball')
    expect(detectSport('Shakhtar Donetsk - Fenerbahçe', 'UEFA Şampiyonlar Ligi maçında')).toBe('football')
  })

  it('knows the hand games in the languages of the broadcasters abroad', () => {
    for (const league of ['Liga Portuguesa de Basquetebol', 'Liga de Baloncesto Endesa', 'Košarkaška liga']) expect(detectSport(league)).toBe('basketball')
    for (const league of ['Liga Una Seguros Voleibol', 'Serie A Pallavolo', 'Odbojkaška liga']) expect(detectSport(league)).toBe('volleyball')
    for (const league of ['Liga Asobal de balonmano', 'Rukometna liga']) expect(detectSport(league)).toBe('handball')
    expect(detectSport('Liga Portugal Betclic')).toBe('football')
  })

  it('falls back on later texts and on the channel', () => {
    expect(detectSport('SUPER LIG (26-27) 12. HAFTA KONYASPOR - BESIKTAS')).toBe('football')
    expect(detectSport('Glasgow Rangers - FC Aberdeen', '', 'Sportdigital Fussball')).toBe('football')
    expect(detectSport('Kaya - Nasaf', '', 'SPOR SMART Full')).toBeNull()
  })

  it('reads capitals written without the Turkish dot, and a cup', () => {
    expect(detectSport('SUPER LIG: Fenerbahçe - Başakşehir')).toBe('football')
    expect(detectSport('SAMPIYONLAR LIGI: Bayern - Arsenal')).toBe('football')
    expect(detectSport('Ziraat Türkiye Kupası: Galatasaray - Bodrum FK')).toBe('football')
    expect(detectSport('BASKETBOL SUPER LIGI: Galatasaray - Efes')).toBe('basketball')
  })

  it('knows the leagues named after their sponsor, and a friendly', () => {
    // "Avrupa Ligi" is football's with UEFA before it and basketball's with THY.
    expect(detectSport('THY Avrupa Ligi: Partizan - Barcelona')).toBe('basketball')
    expect(detectSport('UEFA Avrupa Ligi: Hoffenheim - Anderlecht')).toBe('football')
    expect(detectSport('Hazırlık Maçı: Göztepe - Altay')).toBe('football')
  })

  it('does not take a word inside another for a competition', () => {
    expect(detectSport('Atletico - Cevizli')).toBeNull()
    expect(detectSport('Moto3 Valencia', '')).toBe('motorsport')
    // 2026-12-12: KiKa's "Bibi & Tina" read as football through "lig" in "möglich", and a fixture with
    // "Man" in its name was then put on the children's channel.
    expect(detectSport('Bibi & Tina – Einfach anders', 'Das ist kaum möglich, man glaubt es nicht. Ein lustiger Cupcake.')).toBeNull()
  })

  it('tells American football, hockey and baseball from football', () => {
    expect(detectSport('NFL: Chiefs - Bills')).toBe('americanFootball')
    expect(detectSport('Amerikan Futbolu')).toBe('americanFootball')
    expect(detectSport('NHL')).toBe('hockey')
    expect(detectSport('MLB World Series')).toBe('baseball')
    expect(detectSport('Premier League')).toBe('football')
  })

  it('keeps the desktop’s combat sports and the sports named "other"', () => {
    expect(detectSport('UFC 310: Pantoja - Asakura')).toBe('combat')
    expect(detectSport('PDC Darts: Littler - Humphries')).toBe('other')
  })
})

describe('fillCountries', () => {
  it('gives silent entries the country their category mostly declares', () => {
    const declared = Array.from({ length: 5 }, () => ({ group: 'Ulusal', country: 'TR' }))
    const result = fillCountries([...declared, { group: 'Ulusal', country: null }])
    expect(result.at(-1)?.country).toBe('TR')
  })

  it('does not believe a code only one entry carries', () => {
    const declared = Array.from({ length: 5 }, () => ({ group: 'Filmler', country: 'TR' }))
    const result = fillCountries([...declared, { group: 'Filmler', country: 'ONI' }])
    expect(result.at(-1)?.country).toBe('TR')
  })

  it('keeps a rare code its own category leads with, so a small foreign group stays foreign', () => {
    const declared = Array.from({ length: 5 }, () => ({ group: 'Spor', country: 'TR' }))
    const result = fillCountries([
      ...declared,
      { group: 'PT | SPORTS', country: 'PT' },
      { group: 'AR | SPORTS', country: 'AR' },
      { group: 'Filmler', country: 'PT' }
    ])
    expect(result.slice(-3).map((item) => item.country)).toEqual(['PT', 'AR', 'TR'])
  })
})

describe('parseFixture', () => {
  it('reads "(T)", "Repetición" and "Re-run" as replay markers, not part of a side', () => {
    expect(parseFixture('Galatasaray - Fenerbahçe (T)')).toMatchObject({ away: 'Fenerbahçe', tag: 'replay' })
    expect(parseFixture('Betis - Sevilla Repetición')).toMatchObject({ away: 'Sevilla', tag: 'replay' })
    expect(parseFixture('Arsenal - Chelsea Re-run')).toMatchObject({ away: 'Chelsea', tag: 'replay' })
  })

  it('writes a listing the sports feed found to be a replay as a guide does, its live word gone', () => {
    expect(asReplayTitle('Amedspor - Göztepe')).toBe('Amedspor - Göztepe / Tekrar')
    expect(asReplayTitle('SUPER LIG CORUM FK - AMEDSPOR - CANLI')).toBe('SUPER LIG CORUM FK - AMEDSPOR / Tekrar')
    expect(asReplayTitle('Arsenal - Chelsea / Bant')).toBe('Arsenal - Chelsea / Bant')
    expect(parseFixture(asReplayTitle('Kasımpaşa - Fenerbahçe CANLI'))).toMatchObject({ home: 'Kasımpaşa', away: 'Fenerbahçe', tag: 'replay' })
  })

  it('does not take motorsport sessions or a sport name for teams', () => {
    expect(parseFixture('Moto GP - Moto 3')).toBeNull()
    expect(parseFixture('Fußball Live - The Icon League')).toBeNull()
  })

  it('does not take a show on a sport channel for a match', () => {
    expect(parseFixture('Hausmeister Krause - Ordnung muss sein')).toBeNull()
    expect(parseFixture('Die PS Profis - Mehr Power aus dem Pott')).toBeNull()
    expect(parseFixture('Brighton and Hove Albion - Leeds')).toMatchObject({ home: 'Brighton and Hove Albion' })
  })

  it('does not take the two halves of a hyphenated broadcast word for teams', () => {
    // 2026-12-22: "Post-Match", with a description that spoke of the match, was listed as Post against Match.
    const about = 'Reaction to the Premier League match.'
    for (const title of [
      'Post-Match',
      'POST-MATCH',
      'Post-Match Analysis',
      'Live Post-Game',
      'Half-Time',
      'Full-Time',
      'Extra-Time',
      'Pre-Season',
      'Semi-Finals',
      'League One Play-Offs',
      'Sunday Round-Up Extra',
      'Après-Match',
      'Post-Partido'
    ])
      expect(parseFixture(title, about), title).toBeNull()
    // Spaced as two sides are, and as one of two sides.
    for (const title of ['Post - Match', 'Pre - Match', 'Half – Time', 'Arsenal - Post-Match Reaction', 'Half-Time - Arsenal'])
      expect(parseFixture(title), title).toBeNull()
  })

  it('still reads two sides with a bare hyphen, and a game whose heading holds such a word', () => {
    const about = 'Premier League match.'
    expect(parseFixture('Dover Athletic-Leicester City', about)).toMatchObject({ home: 'Dover Athletic', away: 'Leicester City' })
    expect(parseFixture('Preston-Matlock Town', about)).toMatchObject({ home: 'Preston', away: 'Matlock Town' })
    expect(parseFixture('Semi-Final Arsenal - Chelsea')).toMatchObject({ away: 'Chelsea' })
    expect(parseFixture('Play-Off Final: Arsenal - Chelsea')).toMatchObject({ league: 'Play-Off Final', home: 'Arsenal', away: 'Chelsea' })
  })

  it('reads the match after a matchday, not the matchday as a team', () => {
    expect(parseFixture('Manchester City TV - 11. Spieltag, Manchester City - FC Fulham')).toMatchObject({
      home: 'Manchester City',
      away: 'FC Fulham'
    })
  })

  it('cuts a matchday glued to the home side', () => {
    expect(parseFixture('Trendyol 1.lig Futbol Karşılaşması 15.haftabodrum Fk - Artı Değer Van Spor')).toMatchObject({
      home: 'Bodrum Fk',
      away: 'Artı Değer Van Spor'
    })
  })

  it('reads the mark a part beside the sides carries, as the feed writes a replay after the last bar', () => {
    // tabii Spor, 2026-12-20 18:20: the feed marked it a replay; the mark sat after the competition.
    const title = asReplayTitle('LASK - Fenerbahçe | UEFA Şampiyonlar Ligi Grup Maçları')
    expect(parseFixture(title)).toEqual({
      league: 'UEFA Şampiyonlar Ligi Grup Maçları',
      home: 'LASK',
      away: 'Fenerbahçe',
      tag: 'replay'
    })
    expect(parseFixture('Canlı | Arsenal - Chelsea | Premier League')).toMatchObject({ away: 'Chelsea', tag: 'live' })
    // The sides' own mark leads: a live game whose competition part says "Tekrar" is not taken for one.
    expect(parseFixture('Arsenal - Chelsea CANLI | Premier League')).toMatchObject({ tag: 'live' })
  })

  it('takes the competition from a heading glued to the home side', () => {
    expect(parseFixture('UEFA ŞAMPİYONLAR LİGİ FUTBOL KARŞILAŞMASI LENS - BODO/GLIMT')).toMatchObject({
      league: 'UEFA ŞAMPİYONLAR LİGİ',
      home: 'LENS'
    })
    expect(parseFixture('UEFA ŞAMPİYONLAR LİGİ FUTBOL KARŞILAŞMASI VILLAREAL - SABAH')).toMatchObject({
      league: 'UEFA ŞAMPİYONLAR LİGİ',
      home: 'VILLAREAL',
      away: 'SABAH'
    })
    expect(
      parseFixture('TRENDYOL 1.LİG FUTBOL KARŞILAŞMASI 19.HAFTA MUĞLASPOR KULÜBÜ - KEÇTAŞ ANKARA KEÇİÖRENGÜCÜ')
    ).toMatchObject({ league: 'TRENDYOL 1.LİG' })
    expect(parseFixture('Futbol KarşılaşmasıInter - Genoa')).toMatchObject({ league: null, home: 'Inter' })
  })

  it('reads a condensed "90in30" game as a replay', () => {
    expect(parseFixture('90in30: Atletico Mineiro (BRA) - Boca Juniors (ARG), CONMEBOL Sudamericana (Finale)')).toMatchObject({
      home: 'Atletico Mineiro',
      away: 'Boca Juniors',
      tag: 'replay'
    })
  })

  it('leaves magazines titled like a match out', () => {
    expect(parseFixture('4x4 - Das Allrad Magazin')).toBeNull()
    expect(parseFixture('Futbol Dergi - Haftanın Golleri')).toBeNull()
  })

  it('takes a generic heading glued to the home side off it', () => {
    // 2026-12-12, TABii SPOR: "Futbol KarşılaşmasıReal Betıs - Como" listed as "Karşılaşmasıreal Betıs".
    expect(parseFixture('Futbol KarşılaşmasıInter - Genoa')).toMatchObject({ home: 'Inter', away: 'Genoa' })
    expect(parseFixture('Futbol Karşılaşması: Inter - Genoa')).toMatchObject({ home: 'Inter', away: 'Genoa' })
  })
})
