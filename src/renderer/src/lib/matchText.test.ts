import { describe, expect, it } from 'vitest'
import { makeT } from '@shared/i18n'
import { matchText } from './matchText'

const t = makeT('tr')

describe('why a title has no Play', () => {
  it('says it is still looked for', () => expect(matchText({ kind: 'searching' }, t)).toBe('sağlayıcıda aranıyor…'))
  it('says the provider has none', () => expect(matchText({ kind: 'missing' }, t)).toBe('Sağlayıcı listesinde eşleşme bulunamadı'))
  it('says it is not out, and how far it is', () =>
    expect(matchText({ kind: 'unreleased', status: 'In Production' }, t)).toBe('Henüz yayına girmedi · Yapım aşamasında'))
  it('leaves out a status nobody has a word for', () => expect(matchText({ kind: 'unreleased', status: 'Rumored' }, t)).toBe('Henüz yayına girmedi'))
})
