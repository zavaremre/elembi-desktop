import { describe, expect, it } from 'vitest'
import { shareText } from './shareText'

describe('shareText', () => {
  it('is the title with its year, an empty line and the plot', () => {
    expect(shareText('Örnek Film', '2021', 'Bir özet.')).toBe('Örnek Film (2021)\n\nBir özet.')
  })
  it('leaves out what is not known', () => {
    expect(shareText('Örnek Film', null, '  ')).toBe('Örnek Film')
    expect(shareText('Örnek Film', 2021, undefined)).toBe('Örnek Film (2021)')
  })
})
