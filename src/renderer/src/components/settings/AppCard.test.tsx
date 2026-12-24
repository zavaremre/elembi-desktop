// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { LanguageProvider } from '@/i18n'
import type { AppConfig, UpdateInfo } from '@shared/types'
import { AppCard } from './AppCard'

const CONFIG: AppConfig = {
  xtream: { host: '', user: '', pass: '', output: 'ts' },
  tmdb: { lang: 'tr-TR', region: 'TR' },
  language: 'tr',
  updateCheck: true,
  favorites: [],
  version: '0.15.2',
  dataDir: '',
  platform: 'darwin',
  store: null,
  adultConfirmed: false,
  watchHistory: true
}

describe('AppCard', () => {
  let found: UpdateInfo | null = null
  let isAnswered = true
  const app = {
    update: vi.fn(async () => found),
    updateChecked: vi.fn(async () => isAnswered),
    onUpdate: vi.fn(() => () => undefined),
    installUpdate: vi.fn(async () => undefined)
  }
  const onUpdateCheck = vi.fn()
  const onOpenAbout = vi.fn()
  const show = async (change: Partial<AppConfig> = {}): Promise<void> => {
    render(
      <LanguageProvider lang="tr">
        <AppCard config={{ ...CONFIG, ...change }} onLanguage={vi.fn()} onUpdateCheck={onUpdateCheck} onOpenAbout={onOpenAbout} />
      </LanguageProvider>
    )
    await act(async () => undefined)
  }
  /* The row's note comes first, the version beside the button last. */
  const version = (): string => screen.getAllByRole('status').at(-1)?.textContent ?? ''

  beforeEach(() => {
    found = null
    isAnswered = true
    vi.stubGlobal('elembi', { app })
  })
  afterEach(() => {
    cleanup()
    vi.clearAllMocks()
    vi.unstubAllGlobals()
  })

  it('says "güncel" after a check that found nothing newer', async () => {
    await show()
    expect(version()).toBe('0.15.2, güncel')
  })

  it('does not say "güncel" when the check got no answer', async () => {
    isAnswered = false
    await show()
    expect(version()).toBe('0.15.2')
    expect(screen.getByText('Yeni sürüm var mı, şu an bakılamadı')).toBeTruthy()
  })

  it('asks nothing and claims nothing while the check is off', async () => {
    await show({ updateCheck: false })
    expect(app.update).not.toHaveBeenCalled()
    expect(version()).toBe('0.15.2')
    expect(screen.getByRole('button', { name: 'Kontrol et' }).hasAttribute('disabled')).toBe(true)
    fireEvent.click(screen.getByRole('switch', { name: 'Yeni sürümü kendiliğinden indir' }))
    expect(onUpdateCheck).toHaveBeenCalledWith(true)
  })

  it('offers the restart once a newer version is here, and its page where this copy cannot install it', async () => {
    found = { version: '0.16.0', state: 'ready', percent: 100, url: 'https://example.com/release' }
    await show()
    fireEvent.click(screen.getByRole('button', { name: 'Yeniden başlat' }))
    expect(app.installUpdate).toHaveBeenCalledTimes(1)
    cleanup()
    found = { ...found, state: 'notify' }
    await show()
    expect(screen.getByRole('link', { name: 'İndirme sayfası' }).getAttribute('href')).toBe('https://example.com/release')
  })

  it('leaves updates to the store in a store copy', async () => {
    await show({ store: 'mas' })
    expect(app.update).not.toHaveBeenCalled()
    expect(version()).toBe('0.15.2')
    expect(screen.queryByRole('button', { name: 'Kontrol et' })).toBeNull()
    expect(screen.queryByRole('switch')).toBeNull()
  })

  it('sends the help to the website and opens the page about the app', async () => {
    await show()
    expect(screen.getByRole('link', { name: 'Yardım' }).getAttribute('href')).toBe('https://elembi.com/support/')
    fireEvent.click(screen.getByRole('button', { name: 'Hakkında ve yasal' }))
    expect(onOpenAbout).toHaveBeenCalledTimes(1)
  })
})
