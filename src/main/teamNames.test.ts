import { describe, expect, it } from 'vitest'
import { fixtureKind, foldName, programmeKind, sameTeam, sharedWords, teamWords } from './teamNames'

/* Ported from the mobile app's teamNames.test.ts, so both apps read team names the same way. */

describe('team names', () => {
  it('folds Turkish letters and accents', () => {
    expect(foldName('İstanbul Başakşehir')).toBe('istanbul basaksehir')
    expect(foldName('Atlético Madrid')).toBe('atletico madrid')
    expect(foldName('F.C. København')).toBe('f c kobenhavn')
    expect(foldName('Žalgiris Łódź')).toBe('zalgiris lodz')
  })

  it('keeps distinctive words and adds the Turkish names of places', () => {
    expect([...teamWords(['Manchester City'])]).toEqual(['manchester'])
    expect(teamWords(['Bayern Munich']).has('munih')).toBe(true)
    expect(teamWords(['Olympiacos']).has('olympiakos')).toBe(true)
  })

  it('leaves the marks of a kind of side out of the words', () => {
    expect([...teamWords(['Galatasaray U19'])]).toEqual(['galatasaray'])
    expect([...teamWords(['Fenerbahce 2 W'])]).toEqual(['fenerbahce'])
    expect([...teamWords(['Afyon Bld. Yuntas W'])]).toEqual(['afyon', 'yuntas'])
  })

  it('counts a word several clubs share, not a club under its sides’ and sponsors’ names', () => {
    const teams = [
      'Real Madrid',
      'Atletico Madrid',
      'Rayo Madrid',
      'Partizan',
      'Partizan Mozzart Bet',
      'Partizan Beograd',
      'Fenerbahce',
      'Fenerbahce W'
    ]
    const shared = sharedWords(teams.map((name) => teamWords([name])))
    expect([...shared]).toEqual(['madrid'])
  })
})

describe('the kind of a side', () => {
  it('reads how the feed marks a name', () => {
    expect(fixtureKind(['Fenerbahce 2 W'])).toEqual({ women: true, youth: false, reserve: true })
    expect(fixtureKind(['Galatasaray U19'])).toEqual({ women: false, youth: true, reserve: false })
    expect(fixtureKind(['Bayern München II']).reserve).toBe(true)
    expect(fixtureKind(['Jong Ajax']).reserve).toBe(true)
    expect(fixtureKind(['Schalke 04', 'Galatasaray'])).toEqual({ women: false, youth: false, reserve: false })
  })

  it('reads what a programme says of its sides', () => {
    expect(programmeKind('Sultanlar Ligi: VakıfBank - Eczacıbaşı').women).toBe(true)
    expect(programmeKind('Fenerbahçe (K) - Galatasaray (K)').women).toBe(true)
    expect(programmeKind('Vakıfbank - Imoco', 'CEV Kadınlar Şampiyonlar Ligi').women).toBe(true)
    expect(programmeKind('U19 Elit Ligi: Eyüpspor - Galatasaray').youth).toBe(true)
    expect(programmeKind('UEFA Gençlik Ligi: Bayern Münih - Arsenal').youth).toBe(true)
    expect(programmeKind('3. Liga: Dortmund II - 1860 München').reserve).toBe(true)
    // "Gençlerbirliği" is a club, and K. a town's initial.
    expect(programmeKind('Süper Lig: Gençlerbirliği - K. Maraşspor')).toEqual({
      women: false,
      youth: false,
      reserve: false
    })
  })
})

describe('sameTeam', () => {
  it('takes a name for a team with or without its legal form', () => {
    expect(sameTeam('Sturm Graz', ['SK Sturm Graz'])).toBe(true)
    expect(sameTeam('Fenerbahçe', ['Fenerbahce'])).toBe(true)
  })

  it('does not take two clubs of a city, or a club and its other side, for one team', () => {
    expect(sameTeam('Real Madrid', ['Atletico Madrid'])).toBe(false)
    expect(sameTeam('Manchester City', ['Manchester United'])).toBe(false)
    expect(sameTeam('Galatasaray', ['Galatasaray U19'])).toBe(false)
  })
})
