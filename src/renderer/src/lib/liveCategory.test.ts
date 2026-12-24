import { describe, expect, it } from 'vitest'
import { countryOfGroup, homeCountry, isForeignGroup, liveCategory, withoutCountryLabel } from './liveCategory'

describe('liveCategory', () => {
  it('reads what a group shows before where it is from', () => {
    expect(liveCategory('[TR] Ulusal')).toBe('national')
    expect(liveCategory('TR HABER')).toBe('news')
    expect(liveCategory('TR | BELGESEL')).toBe('documentary')
    expect(liveCategory('[TR] Çocuk')).toBe('kids')
    expect(liveCategory('TR MÜZİK')).toBe('music')
    expect(liveCategory('TR DİNİ')).toBe('religious')
    expect(liveCategory('DE | SPORTS')).toBe('sports')
    expect(liveCategory('[INT] Yabancı')).toBe('foreign')
  })

  it('matches whole words only and falls back to general', () => {
    expect(liveCategory('Intro')).toBe('general')
    expect(liveCategory('DE | GENERAL')).toBe('general')
    expect(liveCategory('')).toBe('general')
  })
})

describe('the home and foreign split', () => {
  it("gathers other countries' groups and foreign ones, never the home groups", () => {
    expect(isForeignGroup('IT | SPORTS', 'tr')).toBe(true)
    expect(isForeignGroup('[INT] Yabancı', 'tr')).toBe(true)
    expect(isForeignGroup('[TR] Spor', 'tr')).toBe(false)
    expect(isForeignGroup('Ulusal', 'tr')).toBe(false)
    expect(isForeignGroup('SPORTS IN 4K', 'tr')).toBe(false)
  })

  it('takes the country the provider lists first for home, however many foreign groups follow', () => {
    expect(homeCountry([{ group: 'VIP' }, { group: '[TR] Ulusal' }, { group: 'PL | GENERAL' }, { group: 'PL | SPORT' }])).toBe('tr')
    expect(homeCountry([{ group: 'DE | GENERAL' }, { group: '[TR] Ulusal' }])).toBe('de')
    expect(homeCountry([{ group: 'Haber' }])).toBeNull()
  })

  it('leaves a German line its own groups', () => {
    expect(isForeignGroup('DE | SPORTS', 'de')).toBe(false)
    expect(isForeignGroup('[TR] Ulusal', 'de')).toBe(true)
  })
})

describe('a label the main process took off the name', () => {
  it('counts like one in the name, and only when it names a country', () => {
    expect(countryOfGroup({ group: 'Spor', groupCountry: 'TR' })).toBe('tr')
    expect(countryOfGroup({ group: 'EX-YU SPORT', groupCountry: 'YU' })).toBe('yu')
    expect(countryOfGroup({ group: 'Yabancı', groupCountry: 'INT' })).toBeNull()
    expect(countryOfGroup({ group: 'Spor' })).toBeNull()
  })

  it('tells home from abroad', () => {
    const groups = [{ group: 'Bilgi' }, { group: 'Ulusal', groupCountry: 'TR' }, { group: 'General', groupCountry: 'DE' }]
    expect(homeCountry(groups)).toBe('tr')
    expect(groups.map((group) => isForeignGroup(group.group, 'tr', countryOfGroup(group)))).toEqual([false, false, true])
  })
})

describe('withoutCountryLabel', () => {
  it('drops a label set apart from the name, at either end', () => {
    expect(withoutCountryLabel('[TR] Ulusal')).toBe('Ulusal')
    expect(withoutCountryLabel('TR | SİNEMA')).toBe('SİNEMA')
    expect(withoutCountryLabel('Spor | TR')).toBe('Spor')
  })

  it('leaves a name without a label, a bare word and a label with nothing behind it', () => {
    expect(withoutCountryLabel('4K | VIP')).toBe('4K | VIP')
    expect(withoutCountryLabel('TR GENEL')).toBe('TR GENEL')
    expect(withoutCountryLabel('[TR]')).toBe('[TR]')
  })
})
