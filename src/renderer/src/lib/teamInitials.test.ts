import { describe, expect, it } from 'vitest'

import { teamInitials } from './teamInitials'

describe('a side’s letters', () => {
  it('are the first letters of its words, or of its one word', () => {
    expect(teamInitials('Real Madrid')).toBe('RM')
    expect(teamInitials('Galatasaray')).toBe('GAL')
    expect(teamInitials('İstanbul Başakşehir')).toBe('İB')
    expect(teamInitials('Paris Saint-Germain')).toBe('PSG')
    expect(teamInitials('Miami')).toBe('MIA')
    expect(teamInitials('Kasımpaşa')).toBe('KAS')
    expect(teamInitials('İstanbulspor')).toBe('İST')
  })

  it('leave out what every club or side is called', () => {
    expect(teamInitials('FC Barcelona')).toBe('BAR')
    expect(teamInitials('1. FC Köln')).toBe('KÖL')
    expect(teamInitials('Manchester United FC')).toBe('MU')
    expect(teamInitials('Türkiye U21')).toBe('TÜR')
    expect(teamInitials('Nesibe Aydın (K)')).toBe('NA')
    // Nothing else to go by.
    expect(teamInitials('FC')).toBe('FC')
  })

  it('are two where the crest is small', () => {
    expect(teamInitials('Paris Saint-Germain', 2)).toBe('PS')
    expect(teamInitials('Galatasaray', 2)).toBe('GA')
  })

  it('come from any script, and are none for a name without a letter', () => {
    expect(teamInitials('Зенит')).toBe('ЗЕН')
    expect(teamInitials('???')).toBe('')
    expect(teamInitials('  ')).toBe('')
  })
})
