import { describe, expect, it } from 'vitest'
import { languageName } from './languageName'

describe('languageName', () => {
  it('names a language in the interface’s language, with a capital', () => {
    expect(languageName('de', 'tr-TR')).toBe('Almanca')
    expect(languageName('en', 'tr-TR')).toBe('İngilizce')
    expect(languageName('de', 'en-GB')).toBe('German')
  })
  it('is none for a code that is no language', () => {
    expect(languageName('xx', 'tr-TR')).toBeNull()
    expect(languageName('?', 'tr-TR')).toBeNull()
  })
})
