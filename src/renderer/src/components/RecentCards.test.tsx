// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { LanguageProvider } from '@/i18n'
import { RecentCards, type RecentActions } from './RecentCards'
import type { RecentEntry } from '@/lib/recent'
import type { Channel, Progress, VodItem } from '@shared/types'

const film: VodItem = {
  id: 7,
  kind: 'vod',
  name: 'Uzak Kıyı',
  cover: null,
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

function mount(entries: RecentEntry[]): { [K in keyof RecentActions]: ReturnType<typeof vi.fn> } {
  const actions = {
    onPlayProgress: vi.fn(),
    onPlayChannel: vi.fn(),
    onOpenVod: vi.fn(),
    onForgetProgress: vi.fn(),
    onMarkWatched: vi.fn(),
    onForgetRecentChannel: vi.fn()
  }
  render(
    <LanguageProvider lang="tr">
      <RecentCards
        entries={entries}
        vod={[film]}
        series={[]}
        favorites={{ rows: [], has: () => false, toggle: vi.fn() }}
        actions={actions}
      />
    </LanguageProvider>
  )
  return actions
}

const menuOf = (name: RegExp): string[] => {
  fireEvent.contextMenu(screen.getByRole('button', { name }))
  return screen.getAllByRole('menuitem').map((item) => item.textContent ?? '')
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
    expect(menuOf(/Uzak Kıyı/)).toEqual(['Devam et', 'Detaylar', 'Favorilere ekle', 'İzlendi olarak işaretle', 'Son izlediklerinden kaldır'])
  })

  it('plays a finished title from its start and does not offer to mark it as seen again', () => {
    const actions = mount([watched(5900)])
    fireEvent.click(screen.getByRole('button', { name: 'Uzak Kıyı, İzlendi' }))
    expect(actions.onPlayProgress).toHaveBeenCalledWith(expect.objectContaining({ position: 0 }))
    expect(menuOf(/Uzak Kıyı/)).toEqual(['Oynat', 'Detaylar', 'Favorilere ekle', 'Son izlediklerinden kaldır'])
  })

  it('takes a channel out of the list', () => {
    const actions = mount([{ kind: 'channel', key: 'live:3', at: 0, channel }])
    menuOf(/Kanal 3/)
    fireEvent.click(screen.getByRole('menuitem', { name: 'Son izlediklerinden kaldır' }))
    expect(actions.onForgetRecentChannel).toHaveBeenCalledWith(3)
  })
})
