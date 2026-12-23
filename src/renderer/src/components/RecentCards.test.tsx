// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { LanguageProvider } from '@/i18n'
import { TitleRemindersContext } from '@/hooks/useTitleReminders'
import { RecentCards, type RecentActions } from './RecentCards'
import { ToastContext } from './toast/ToastContext'
import type { RecentEntry } from '@/lib/recent'
import type { Channel, Progress, VodItem } from '@shared/types'

const film: VodItem = {
  id: 7,
  kind: 'vod',
  name: 'Uzak Kıyı (2019)',
  cover: 'https://poster.example/7.jpg',
  rating: null,
  group: 'Dram',
  country: null,
  audio: null,
  added: 0
}
const channel: Channel = { id: 3, num: 3, name: 'Kanal 3', logo: null, group: '', epgId: null, country: null, url: '', archive: false }

const watched = (position: number): RecentEntry => {
  const progress: Progress = { key: 'vod:7', kind: 'vod', id: 7, url: '', title: 'Uzak Kıyı', position, duration: 6000, updated: 0 }
  return { kind: 'progress', key: progress.key, at: 0, progress }
}

type Mounted = { [K in keyof RecentActions | 'ask' | 'toast']: ReturnType<typeof vi.fn> }

function mount(entries: RecentEntry[], page: VodItem = film): Mounted {
  const ask = vi.fn()
  const toast = vi.fn()
  const actions = {
    onPlayProgress: vi.fn(),
    onPlayChannel: vi.fn(),
    onOpenChannel: vi.fn(),
    onOpenVod: vi.fn(),
    onForgetProgress: vi.fn(),
    onMarkWatched: vi.fn(),
    onForgetRecentChannel: vi.fn()
  }
  render(
    <LanguageProvider lang="tr">
      <ToastContext.Provider value={toast}>
        <TitleRemindersContext.Provider value={{ of: () => null, ask }}>
          <RecentCards
            entries={entries}
            vod={[page]}
            series={[]}
            favorites={{ rows: [], has: () => false, toggle: vi.fn() }}
            actions={actions}
          />
        </TitleRemindersContext.Provider>
      </ToastContext.Provider>
    </LanguageProvider>
  )
  return { ...actions, ask, toast }
}

const menuOf = (name: RegExp): string[] => {
  fireEvent.contextMenu(screen.getByRole('button', { name }))
  return screen.getAllByRole('menuitem').map((item) => item.textContent ?? '')
}

const choose = (name: string): void => {
  fireEvent.click(screen.getByRole('menuitem', { name }))
}

describe('RecentCards', () => {
  beforeEach(() => vi.stubGlobal('elembi', { iptv: { guide: async () => [] } }))
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('resumes an unfinished title where it was left', () => {
    const actions = mount([watched(1500)])
    fireEvent.click(screen.getByRole('button', { name: /Uzak Kıyı/ }))
    expect(actions.onPlayProgress).toHaveBeenCalledWith(expect.objectContaining({ position: 1500 }))
    expect(menuOf(/Uzak Kıyı/)).toEqual([
      'Devam et',
      'Detaylar',
      'Favorilere ekle',
      'Hatırlat',
      'Paylaş',
      'İzlendi olarak işaretle',
      'Son izlediklerinden kaldır'
    ])
  })

  it('plays a finished title from its start and does not offer to mark it as seen again', () => {
    const actions = mount([watched(5900)])
    fireEvent.click(screen.getByRole('button', { name: 'Uzak Kıyı, İzlendi' }))
    expect(actions.onPlayProgress).toHaveBeenCalledWith(expect.objectContaining({ position: 0 }))
    expect(menuOf(/Uzak Kıyı/)).toEqual(['Oynat', 'Detaylar', 'Favorilere ekle', 'Hatırlat', 'Paylaş', 'Son izlediklerinden kaldır'])
  })

  it('takes a channel out of the list', () => {
    const actions = mount([{ kind: 'channel', key: 'live:3', at: 0, channel }])
    menuOf(/Kanal 3/)
    choose('Son izlediklerinden kaldır')
    expect(actions.onForgetRecentChannel).toHaveBeenCalledWith(3)
  })

  it("opens a channel's guide without playing it", () => {
    const actions = mount([{ kind: 'channel', key: 'live:3', at: 0, channel }])
    expect(menuOf(/Kanal 3/)).toEqual(['Oynat', 'Yayın akışı', 'Favorilere ekle', 'Son izlediklerinden kaldır'])
    choose('Yayın akışı')
    expect(actions.onOpenChannel).toHaveBeenCalledWith(channel)
    expect(actions.onPlayChannel).not.toHaveBeenCalled()
  })

  it('asks when to be reminded of a title, with the focus already back on its card', () => {
    const { ask } = mount([watched(1500)])
    ask.mockImplementation(() => expect(document.activeElement).toBe(screen.getByRole('button', { name: /Uzak Kıyı/ })))
    menuOf(/Uzak Kıyı/)
    choose('Hatırlat')
    expect(ask).toHaveBeenCalledWith(film, { title: 'Uzak Kıyı', image: film.cover })
  })

  it('has no reminder for an adult title, whose name would come up over any page', () => {
    mount([watched(1500)], { ...film, adult: true })
    expect(menuOf(/Uzak Kıyı/)).not.toContain('Hatırlat')
  })

  it('shares a title by its name and year', async () => {
    const copyText = vi.fn().mockResolvedValue(true)
    vi.stubGlobal('elembi', { iptv: { guide: async () => [] }, app: { copyText } })
    const { toast } = mount([watched(1500)])
    menuOf(/Uzak Kıyı/)
    choose('Paylaş')
    expect(copyText).toHaveBeenCalledWith('Uzak Kıyı (2019)')
    await vi.waitFor(() => expect(toast).toHaveBeenCalledWith('Kopyalandı, istediğin yere yapıştırabilirsin'))
  })
})
