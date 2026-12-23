// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ReactNode } from 'react'
import { LanguageProvider } from '@/i18n'
import { AdultGateContext } from '@/hooks/useAdultGate'
import type { PreviewDock } from '@/hooks/usePreviewDock'
import { SPORT_KEY } from '@/lib/liveGroups'
import { buildProviderIndex } from '@/lib/providerIndex'
import type { Channel, EpgEntry, VodItem } from '@shared/types'
import { LiveTvPage } from './LiveTvPage'

const HOUR = 3_600_000
const NOW = new Date(2026, 5, 10, 20, 30).getTime()
/** The list's height in the test: ten rows of 76 px. */
const LIST_HEIGHT = 760

const channel = (id: number, name: string, group: string, extra: Partial<Channel> = {}): Channel => ({
  id,
  num: id,
  name,
  logo: null,
  group,
  epgId: null,
  country: null,
  url: `http://panel.test/${id}`,
  archive: false,
  ...extra
})

const MANY = Array.from({ length: 1000 }, (_, i) => channel(100 + i, `Kanal ${i + 1}`, '[TR] Ulusal'))
const NORD = channel(5000, 'Nord TV', 'DE | GENERAL')
const NIGHT = channel(6000, 'Gizli Kanal', 'Gece', { adult: true })
const CHANNELS = [...MANY, NORD, NIGHT]

const programme = (title: string, from: number): EpgEntry => ({ title, description: 'Konu.', start: NOW + from, stop: NOW + from + HOUR })
const evening = async (id: number): Promise<EpgEntry[]> => (id === 101 ? [] : [programme(`Program ${id}`, -HOUR / 2), programme('Sonraki', HOUR / 2)])
const guide = vi.fn(evening)

const playback = {
  target: null,
  mode: 'full' as const,
  previewFull: null,
  previewChannel: vi.fn(async () => undefined),
  closePreview: vi.fn(),
  close: vi.fn(),
  tryAnyway: vi.fn()
}
const onWatch = vi.fn()
const ask = vi.fn()
const dock: { current: PreviewDock | null } = { current: null }

type Props = Parameters<typeof LiveTvPage>[0]
const page = (props: Partial<Props>, isAdult: boolean): ReactNode => (
  <LanguageProvider lang="tr">
    <AdultGateContext value={{ confirmed: isAdult, request: ask, revoke: () => undefined }}>
      <LiveTvPage
        initialGroup={null}
        initialChannelId={null}
        channels={CHANNELS}
        recentChannels={[]}
        favorites={{ rows: [], has: () => false, toggle: () => undefined }}
        loading={false}
        playback={playback}
        dock={dock}
        reminders={{ has: () => false, toggle: () => undefined }}
        providerIndex={{ findAll: () => [] }}
        genres={[]}
        onWatch={onWatch}
        onOpenFilm={() => undefined}
        {...props}
      />
    </AdultGateContext>
  </LanguageProvider>
)
const show = async (props: Partial<Props> = {}, isAdult = false): Promise<void> => {
  render(page(props, isAdult))
  await wait(300)
}
const wait = (ms: number): Promise<void> => act(async () => void (await vi.advanceTimersByTimeAsync(ms)))
const list = (): HTMLElement => screen.getByRole('listbox', { name: /^Ulusal,/ })
const rows = (): HTMLElement[] => within(list()).getAllByRole('option')

describe('LiveTvPage', () => {
  beforeEach(() => {
    vi.useFakeTimers({ now: NOW })
    guide.mockImplementation(evening)
    vi.stubGlobal('elembi', {
      iptv: { guide },
      art: { catalogue: async () => ({ isFull: true, facts: {}, state: 'ready' }), onChanged: () => () => undefined }
    })
    vi.stubGlobal('ResizeObserver', class {
      observe(): void {}
      disconnect(): void {}
    })
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(LIST_HEIGHT)
  })
  afterEach(() => {
    cleanup()
    vi.clearAllMocks()
    vi.restoreAllMocks()
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('opens no stream by itself, and reads the guide of the rows in view only', async () => {
    await show()
    expect(playback.previewChannel).not.toHaveBeenCalled()
    expect(onWatch).not.toHaveBeenCalled()
    expect(rows().length).toBeLessThan(20)
    expect(new Set(guide.mock.calls.map(([id]) => id)).size).toBeLessThan(15)
    expect(rows()[0]?.getAttribute('aria-setsize')).toBe('1000')
    expect(screen.getByRole('heading', { level: 2 }).textContent).toBe('Program 100')
  })

  it('opens on the channel it was sent to, in its own group, and plays nothing', async () => {
    await show({ initialChannelId: MANY[400]?.id ?? null })
    expect(rows().find((row) => row.getAttribute('aria-selected') === 'true')?.getAttribute('aria-posinset')).toBe('401')
    expect(screen.getByRole('heading', { level: 2 }).textContent).toBe('Program 500')
    expect(playback.previewChannel).not.toHaveBeenCalled()
  })

  it('starts the channel the viewer stops at, muted in the frame', async () => {
    await show()
    for (const row of rows().slice(1, 6)) fireEvent.click(row)
    await wait(600)
    expect(playback.previewChannel).toHaveBeenCalledTimes(1)
    expect(playback.previewChannel).toHaveBeenCalledWith(MANY[5])
    expect(dock.current?.channelId).toBe(MANY[5]?.id)
  })

  it('goes along the rows with the arrows, picks with Enter and plays the picked one with Enter', async () => {
    await show()
    fireEvent.keyDown(list(), { key: 'ArrowDown' })
    fireEvent.keyDown(list(), { key: 'ArrowDown' })
    expect(list().getAttribute('aria-activedescendant')).toBe(rows()[2]?.id)
    await wait(600)
    expect(playback.previewChannel).not.toHaveBeenCalled()
    fireEvent.keyDown(list(), { key: 'Enter' })
    await wait(600)
    expect(playback.previewChannel).toHaveBeenCalledWith(MANY[2])
    fireEvent.keyDown(list(), { key: 'Enter', repeat: true })
    expect(onWatch).not.toHaveBeenCalled()
    fireEvent.keyDown(list(), { key: 'Enter' })
    expect(onWatch).toHaveBeenCalledWith(MANY[2])
  })

  it('draws the end of a long list when it is asked for', async () => {
    await show()
    fireEvent.keyDown(list(), { key: 'End' })
    fireEvent.scroll(list())
    expect(rows().at(-1)?.getAttribute('aria-posinset')).toBe('1000')
    expect(rows().length).toBeLessThan(20)
  })

  it('says when a channel has no guide, and leaves the film page out', async () => {
    await show()
    const row = rows()[1]
    expect(row?.textContent).toContain('Kanal 2')
    expect(row?.textContent).toContain('Yayın akışı bilinmiyor')
    fireEvent.click(row as HTMLElement)
    await wait(600)
    expect(screen.getByRole('heading', { level: 2 }).textContent).toBe('Kanal 2')
    expect(screen.getByText('Bu kanalın yayın akışı yok.')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Film sayfası' })).toBeNull()
  })

  it('offers the page of the film on now when the provider carries it', async () => {
    const film: VodItem = { id: 9, kind: 'vod', name: 'Uzun Yol (2014)', cover: null, rating: null, group: 'Film', country: null, audio: null, added: 0 }
    const onOpenFilm = vi.fn()
    guide.mockResolvedValue([{ title: 'Uzun Yol (2014)', description: '', start: NOW - HOUR / 2, stop: NOW + 1.5 * HOUR }])
    await show({ providerIndex: buildProviderIndex([film]), onOpenFilm })
    fireEvent.click(screen.getByRole('button', { name: 'Film sayfası' }))
    expect(onOpenFilm).toHaveBeenCalledWith(film)
  })

  it('puts the foreign groups under their own heading', async () => {
    await show()
    const foreign = screen.getByRole('group', { name: 'Yurt dışı' })
    expect(within(foreign).getByRole('option').textContent).toContain('Almanya')
    fireEvent.click(within(foreign).getByRole('option'))
    expect(screen.getByRole('listbox', { name: /^Almanya,/ })).toBeTruthy()
    /* Looking through another group leaves the picked channel alone. */
    expect(screen.getByRole('heading', { level: 2 }).textContent).toMatch(/^Program 100/)
  })

  it('asks before it shows an adult group, and names none of its channels until then', async () => {
    await show()
    fireEvent.click(screen.getByRole('option', { name: /^Gece/ }))
    await wait(300)
    expect(screen.queryByText('Gizli Kanal')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: /1 kanal/ }))
    expect(ask).toHaveBeenCalledTimes(1)
    expect(guide.mock.calls.some(([id]) => id === NIGHT.id)).toBe(false)
  })

  it('says when every connection of the line is taken, and tries again only when asked', async () => {
    await show({ playback: { ...playback, previewFull: { channelId: 100, others: 1, max: 1 } } })
    await wait(10_000)
    expect(playback.tryAnyway).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Tekrar dene' }))
    expect(playback.tryAnyway).toHaveBeenCalledTimes(1)
  })

  it('opens on the sport channels when the Sport page sent the viewer there', async () => {
    const sport = channel(7000, 'Saha 1', '[TR] Spor')
    await show({ initialGroup: SPORT_KEY, channels: [...CHANNELS, sport] })
    const opened = screen.getByRole('listbox', { name: /^Spor,/ })
    expect(within(opened).getAllByRole('option')).toHaveLength(1)
    expect(within(opened).getByText('Saha 1')).toBeTruthy()
    expect(playback.previewChannel).not.toHaveBeenCalled()
  })

  it('closes the preview with the page', async () => {
    await show()
    playback.closePreview.mockClear()
    cleanup()
    expect(playback.closePreview).toHaveBeenCalledTimes(1)
  })

  it('stands still while the list loads, and says when there is none', async () => {
    await show({ channels: [], loading: true })
    expect(screen.getByRole('main').getAttribute('aria-busy')).toBe('true')
    cleanup()
    await show({ channels: [] })
    expect(screen.getByText('Sağlayıcında gösterilecek kanal yok.')).toBeTruthy()
  })
})
