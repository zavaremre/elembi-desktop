import { describe, expect, it } from 'vitest'
import { parseTeamBadge, teamKey, teamSearchUrl } from './teamSearch'

const answer = (...teams: Record<string, string | null>[]): string => JSON.stringify({ teams })

describe('teamSearchUrl', () => {
  it('asks for a country in English and for a club as it is written', () => {
    expect(teamSearchUrl('Türkiye')).toMatch(/t=Turkey$/)
    expect(teamSearchUrl('İSPANYA')).toMatch(/t=Spain$/)
    expect(teamSearchUrl(' Real Madrid ')).toMatch(/t=Real%20Madrid$/)
  })

  it('asks for the clubs the listings abroad name their own way by the name the database knows', () => {
    expect(teamSearchUrl('Vitória SC')).toBe(teamSearchUrl('Vitória Guimarães'))
    expect(teamSearchUrl('Inter Mailand')).toMatch(/t=Inter%20Milan$/)
    expect(teamSearchUrl('AS Rom')).toMatch(/t=Roma$/)
  })
})

describe('teamKey', () => {
  it('is one for a team however the guide spaces or capitalises it', () => {
    expect(teamKey('  KUZEY   Işıkları ')).toBe(teamKey('Kuzey Işıkları'))
  })
})

describe('parseTeamBadge', () => {
  it('reads the crest past the control characters the descriptions carry', () => {
    expect(parseTeamBadge('{"teams":[{"strTeam":"Lyon","strBadge":"https://b/1.png","strDescriptionEN":"a\u0001b"}]}', 'Lyon')).toBe('https://b/1.png')
    expect(parseTeamBadge(answer({ strTeam: 'Lyon', strTeamBadge: 'https://b/2.png' }), 'Lyon')).toBe('https://b/2.png')
  })

  it('has none for a team the database does not know, and throws when the answer is not one', () => {
    expect(parseTeamBadge('{"teams":null}', 'Lyon')).toBeNull()
    expect(() => parseTeamBadge('<html>busy</html>', 'Lyon')).toThrow()
  })

  it('takes no crest of a team whose name only holds the letters asked for', () => {
    const talon = { strTeam: 'PSG Talon', strSport: 'ESports', strTeamShort: 'PSG', strBadge: 'https://b/talon.png' }
    expect(parseTeamBadge(answer(talon), 'PSG')).toBeNull()
    expect(parseTeamBadge(answer({ strTeam: 'Paris 15', strSport: 'Rugby', strBadge: 'https://b/15.png' }), 'Paris')).toBeNull()
  })

  it('finds the team behind a namesake, by its own name, another or its short one', () => {
    const sides = answer(
      { strTeam: 'Inter Miami', strBadge: 'https://b/miami.png' },
      { strTeam: 'Inter Milan', strTeamShort: 'INT', strTeamAlternate: 'Internazionale, Inter', strBadge: 'https://b/inter.png' }
    )
    for (const name of ['Inter Milan', 'INTER', 'internazionale', 'INT']) expect(parseTeamBadge(sides, name)).toBe('https://b/inter.png')
  })

  it('knows a club with or without its legal form, accents or a Turkish name, and no other club by a shared place', () => {
    const badgeOf = (strTeam: string, name: string): string | null => parseTeamBadge(answer({ strTeam, strBadge: 'b' }), name)
    expect(badgeOf('Eldense', 'CD Eldense')).toBe('b')
    expect(badgeOf('Vitoria Guimaraes', 'Vitória Guimarães')).toBe('b')
    expect(badgeOf('Germany', 'Almanya')).toBe('b')
    expect(badgeOf('Deportivo Cali', 'Deportivo')).toBeNull()
    expect(badgeOf('FC', 'SC')).toBeNull()
  })
})
