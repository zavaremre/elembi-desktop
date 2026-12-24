// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { LanguageProvider } from '@/i18n'
import { AboutPage } from './AboutPage'

describe('AboutPage', () => {
  const copyText = vi.fn(async () => true)
  const openDataDir = vi.fn(async () => '')
  const onPage = vi.fn()

  beforeEach(() => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    vi.stubGlobal('elembi', { app: { copyText, openDataDir } })
    render(
      <LanguageProvider lang="tr">
        <AboutPage config={null} onPage={onPage} onBack={vi.fn()} />
      </LanguageProvider>
    )
  })
  afterEach(() => {
    cleanup()
    vi.clearAllMocks()
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  it('sends every legal text to the website', () => {
    const paths = ['Gizlilik', 'Koşullar', 'Yasal uyarı', 'Telif hakkı', 'KVKK aydınlatma metni'].map((name) => screen.getByRole('link', { name }).getAttribute('href'))
    expect(paths).toEqual(['privacy', 'terms', 'legal', 'copyright', 'kvkk'].map((path) => `https://elembi.com/${path}/`))
  })

  it('opens the pages the app keeps itself', () => {
    fireEvent.click(screen.getByRole('button', { name: 'Açık kaynak lisansları' }))
    fireEvent.click(screen.getByRole('button', { name: 'Verilerini sil' }))
    expect(onPage.mock.calls).toEqual([['licenses'], ['deleteData']])
  })

  it('copies the text to pass on', async () => {
    await act(async () => void fireEvent.click(screen.getByRole('button', { name: 'Metni kopyala' })))
    expect(copyText).toHaveBeenCalledWith(expect.stringContaining('https://elembi.com/'))
  })

  it('says so when the system cannot show the folder', async () => {
    openDataDir.mockResolvedValueOnce('no file manager')
    await act(async () => void fireEvent.click(screen.getByRole('button', { name: 'Klasörü göster' })))
    expect(screen.getByText(/^Klasör açılamadı/)).toBeTruthy()
    expect(document.body.textContent).not.toContain('no file manager')
  })
})
