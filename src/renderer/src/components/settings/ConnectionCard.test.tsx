// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { LanguageProvider } from '@/i18n'
import type { GuideStatus } from '@shared/guideStatus'
import { ConnectionCard, type ConnectionCardProps } from './ConnectionCard'

const NOW = new Date(2026, 5, 10, 18, 0).getTime()
const HOUR = 3_600_000
const GUIDE: GuideStatus = { fetchedAt: NOW - HOUR, endsAt: NOW + 24 * HOUR, failedAt: null, askableAt: NOW - HOUR / 2, isDownloading: false }

const user = { status: 'Active', expires: '12 Mart 2027', expiresAt: NOW + 900 * HOUR, maxConnections: '1', activeConnections: '0' }
const props: ConnectionCardProps = {
  status: { ok: true, message: '', user, listedAt: new Date(2026, 5, 10, 13, 52).getTime() },
  isConnecting: false,
  line: { state: 'ok' },
  isOnline: true,
  isRefreshing: false,
  onRefresh: vi.fn(),
  onRetry: vi.fn(),
  onUpdateDetails: vi.fn(),
  onEditProvider: vi.fn(),
  onNewGuide: vi.fn()
}

describe('ConnectionCard', () => {
  let guide = GUIDE
  const iptv = {
    onHealth: () => () => undefined,
    health: () => new Promise(() => undefined),
    guideStatus: vi.fn(async () => guide),
    refreshGuide: vi.fn(async () => guide)
  }
  const show = async (change: Partial<ConnectionCardProps> = {}): Promise<void> => {
    render(
      <LanguageProvider lang="tr">
        <ConnectionCard {...props} {...change} />
      </LanguageProvider>
    )
    await act(async () => undefined)
  }
  const press = (name: string): Promise<void> => act(async () => void fireEvent.click(screen.getByRole('button', { name })))

  beforeEach(() => {
    vi.useFakeTimers({ now: NOW })
    guide = GUIDE
    vi.stubGlobal('elembi', { iptv })
  })
  afterEach(() => {
    cleanup()
    vi.clearAllMocks()
    vi.unstubAllGlobals()
    vi.useRealTimers()
  })

  it('says the subscription works and when its lists were read, and asks for nothing', async () => {
    await show()
    expect(screen.getByRole('group', { name: 'Bağlantı çalışıyor' }).textContent).toContain('12 Mart 2027 tarihine kadar geçerli')
    expect(screen.getByRole('group', { name: 'Kanallar ve yayın akışı' }).textContent).toContain('Bugün 13:52’de yenilendi')
    expect(props.onRefresh).not.toHaveBeenCalled()
    expect(iptv.refreshGuide).not.toHaveBeenCalled()
  })

  it('reads the lists and the guide again on "Yenile"', async () => {
    await show()
    await press('Yenile')
    expect(props.onRefresh).toHaveBeenCalledTimes(1)
    expect(iptv.refreshGuide).toHaveBeenCalledTimes(1)
  })

  it.each([
    ['within its pause', NOW + 1],
    ['while the line refuses the password', null]
  ])('leaves the guide alone %s', async (_when, askableAt) => {
    guide = { ...GUIDE, askableAt }
    await show()
    await press('Yenile')
    expect(props.onRefresh).toHaveBeenCalledTimes(1)
    expect(iptv.refreshGuide).not.toHaveBeenCalled()
  })

  it('cannot be asked again while a refresh runs', async () => {
    await show({ isRefreshing: true })
    expect(screen.getByRole('button', { name: 'Yenile' }).hasAttribute('disabled')).toBe(true)
    expect(screen.getByText('Yenileniyor…')).toBeTruthy()
  })

  it('leads out of a refused password, and out of a failed login', async () => {
    await show({ line: { state: 'badCredentials' } })
    await press('Bilgileri güncelle')
    expect(props.onUpdateDetails).toHaveBeenCalledTimes(1)
    cleanup()
    await show({ status: null })
    await press('Tekrar dene')
    expect(props.onRetry).toHaveBeenCalledTimes(1)
  })

  it('shows neither the address nor the user name', async () => {
    await show()
    await press('Değiştir')
    expect(props.onEditProvider).toHaveBeenCalledTimes(1)
    expect(document.body.textContent).not.toMatch(/https?:|kullanıcı/i)
  })
})
