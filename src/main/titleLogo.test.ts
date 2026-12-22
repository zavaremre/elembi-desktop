import { describe, expect, it, vi } from 'vitest'
import { chooseLogo, type LogoTitle, type RawArtwork } from './titleLogo'

const logosIn = (...languages: (string | null)[]): RawArtwork[] =>
  languages.map((language) => ({ iso_639_1: language, file_path: `/${language ?? 'none'}.png` }))

/** TMDB's answer for tv 71446: Turkey has no name of its own for it, and its logos carry the English one. */
const casa = (title: string, ...languages: (string | null)[]): LogoTitle => ({
  title,
  originalTitle: 'La casa de papel',
  originalLanguage: 'es',
  logos: logosIn(...languages)
})
const spanish = async (language: string): Promise<RawArtwork[]> => logosIn(language)

describe('chooseLogo', () => {
  it('takes the interface language wherever TMDB lists it, and asks nothing more', async () => {
    const ask = vi.fn(spanish)
    expect(await chooseLogo(casa('La casa de papel', 'en', null, 'tr'), 'tr-TR', ask)).toBe('/tr.png')
    expect(await chooseLogo(casa('Money Heist', 'tr', null, 'en'), 'en-US', ask)).toBe('/en.png')
    expect(ask).not.toHaveBeenCalled()
  })

  it('keeps the original logo where the title keeps its original name (La casa de papel in Turkish)', async () => {
    const ask = vi.fn(spanish)
    expect(await chooseLogo(casa('La casa de papel', 'en', null), 'tr-TR', ask)).toBe('/es.png')
    expect(ask).toHaveBeenCalledExactlyOnceWith('es')
  })

  it('asks for no original logo where the title goes by a translated name (Money Heist in English)', async () => {
    const ask = vi.fn(spanish)
    expect(await chooseLogo(casa('Money Heist', 'tr', null), 'en-US', ask)).toBe('/tr.png')
    expect(ask).not.toHaveBeenCalled()
  })

  it('ignores case, accents, spaces and punctuation between the two names', async () => {
    const names = { title: 'AMELIE, POULAIN', originalTitle: 'Amélie Poulain', originalLanguage: 'fr' }
    expect(await chooseLogo({ ...names, logos: logosIn('en') }, 'tr-TR', spanish)).toBe('/fr.png')
  })

  it('takes the English logo of a title with a Turkish name and no Turkish logo', async () => {
    const ask = vi.fn(spanish)
    const names = { title: 'Gümüş Liman', originalTitle: 'Puerto de plata', originalLanguage: 'es' }
    expect(await chooseLogo({ ...names, logos: logosIn(null, 'en') }, 'tr-TR', ask)).toBe('/en.png')
    expect(ask).not.toHaveBeenCalled()
  })

  it('reads no logo in another script, nor one whose name says no script', async () => {
    const ask = vi.fn(spanish)
    for (const name of ['千と千尋の神隠し', 'BLUE 千尋', '1987']) {
      const names = { title: name, originalTitle: name, originalLanguage: 'ja' }
      expect(await chooseLogo({ ...names, logos: logosIn(null, 'en') }, 'tr-TR', ask)).toBe('/en.png')
    }
    expect(ask).not.toHaveBeenCalled()
  })

  it('has the original logo in hand when the original is English or Turkish', async () => {
    const ask = vi.fn(spanish)
    const english = { title: 'Wednesday', originalTitle: 'Wednesday', originalLanguage: 'en' }
    expect(await chooseLogo({ ...english, logos: logosIn(null, 'en') }, 'tr-TR', ask)).toBe('/en.png')
    const turkish = { title: 'Şahsiyet', originalTitle: 'Şahsiyet', originalLanguage: 'tr' }
    expect(await chooseLogo({ ...turkish, logos: logosIn(null, 'tr') }, 'en-US', ask)).toBe('/tr.png')
    expect(ask).not.toHaveBeenCalled()
  })

  it('goes on to the other language when the extra request fails or finds no original logo', async () => {
    const title = casa('La casa de papel', null, 'en')
    expect(await chooseLogo(title, 'tr-TR', () => Promise.reject(new Error('refused')))).toBe('/en.png')
    expect(await chooseLogo(title, 'tr-TR', async () => [])).toBe('/en.png')
  })

  it('ends with art without text, then the original language, then the first there is', async () => {
    const names = { title: 'Gümüş Liman', originalTitle: 'Puerto de plata', originalLanguage: 'es' }
    expect(await chooseLogo({ ...names, logos: logosIn('fr', 'es', null) }, 'tr-TR', spanish)).toBe('/none.png')
    expect(await chooseLogo({ ...names, logos: logosIn('fr', 'es') }, 'tr-TR', spanish)).toBe('/es.png')
    expect(await chooseLogo({ ...names, logos: logosIn('fr') }, 'tr-TR', spanish)).toBe('/fr.png')
    expect(await chooseLogo({ ...names, logos: [] }, 'tr-TR', spanish)).toBeNull()
  })
})
