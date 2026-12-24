// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { LanguageProvider } from '@/i18n'
import { ListPage, type ListView } from './ListPage'
import type { Progress, TrendingPerson, VodItem } from '@shared/types'

/** Stands in for the browser's observer; [seen] says the end of the list came into view. */
let seen: (() => void) | null = null
class FakeObserver {
  constructor(private readonly report: IntersectionObserverCallback) {}
  observe(target: Element): void {
    seen = () => this.report([{ isIntersecting: true, target } as unknown as IntersectionObserverEntry], this as unknown as IntersectionObserver)
  }
  disconnect(): void {
    seen = null
  }
}

const series = (id: number): VodItem => ({
  id,
  kind: 'series',
  name: `Dizi ${id}`,
  cover: null,
  rating: null,
  group: 'Dram',
  country: null,
  audio: null,
  added: Date.now()
})
const progress: Progress = { key: 'vod:1', kind: 'vod', id: 1, url: '', title: 'Uzak Kıyı', position: 10, duration: 100, updated: 0 }
const person: TrendingPerson = { id: 4, name: 'Bir Oyuncu', profile: null, titles: [] }

function mount(view: ListView, loading = false) {
  const handlers = { onOpenPlatform: vi.fn(), onOpenPerson: vi.fn(), onOpenVod: vi.fn(), onClearHistory: vi.fn() }
  render(
    <LanguageProvider lang="tr">
      <ListPage
        view={view}
        loading={loading}
        isPlayable={() => true}
        genres={[{ id: 18, name: 'Suç', kind: 'tv' }]}
        favorites={{ rows: [], has: () => false, toggle: vi.fn() }}
        onOpenTmdb={vi.fn()}
        vod={[]}
        series={[]}
        recentActions={{
          onPlayProgress: vi.fn(),
          onPlayChannel: vi.fn(),
          onOpenChannel: vi.fn(),
          onOpenVod: vi.fn(),
          onForgetProgress: vi.fn(),
          onMarkWatched: vi.fn(),
          onForgetRecentChannel: vi.fn()
        }}
        {...handlers}
      />
    </LanguageProvider>
  )
  return handlers
}

const clearButton = (): HTMLElement | null => screen.queryByRole('button', { name: 'Geçmişi temizle' })

describe('ListPage', () => {
  beforeEach(() => {
    vi.stubGlobal('IntersectionObserver', FakeObserver)
    vi.stubGlobal('elembi', {
      art: {
        posters: async () => ({}),
        onChanged: () => () => undefined,
        catalogue: async () => ({ isFull: true, facts: { 'series-7': { tmdbId: 7, genres: [18], year: 2019, budget: null, originalLanguage: null } }, state: 'active' })
      },
      iptv: { guide: async () => [] }
    })
  })
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('draws a long list a page at a time as its end comes near', async () => {
    mount({ kind: 'provider', title: 'Yeni bölümler', note: 'added', items: Array.from({ length: 130 }, (_, i) => series(i)) })
    const cards = (): number => screen.getAllByRole('button', { name: 'Favorilere ekle' }).length
    expect(cards()).toBe(60)
    await act(async () => seen?.())
    expect(cards()).toBe(120)
    await act(async () => seen?.())
    expect(cards()).toBe(130)
    expect(seen).toBeNull()
  })

  it('puts the year and the genre under a title, never the category the provider files it in', async () => {
    mount({ kind: 'provider', title: 'Yeni diziler', items: [series(7), series(8)] })
    expect(await screen.findByText('2019 · Suç')).toBeTruthy()
    expect(document.body.textContent).not.toContain('Dram')
  })

  it('opens a platform and a person from their grids', () => {
    const platforms = mount({
      kind: 'platforms',
      title: 'Platformlar',
      items: [{ key: 'netflix', name: 'Netflix', count: 12, categories: ['NETFLIX TR'], logo: null }]
    })
    fireEvent.click(screen.getByRole('button', { name: /Netflix/ }))
    expect(platforms.onOpenPlatform).toHaveBeenCalledWith('Netflix', ['NETFLIX TR'])
    cleanup()
    const people = mount({ kind: 'people', title: 'Kişiler', items: [person] })
    fireEvent.click(screen.getByRole('button', { name: /Bir Oyuncu/ }))
    expect(people.onOpenPerson).toHaveBeenCalledWith({ id: 4, name: 'Bir Oyuncu' })
  })

  it('clears the history from its own page, after asking', () => {
    const { onClearHistory } = mount({ kind: 'history', title: 'Son izlenenler', items: [{ kind: 'progress', key: 'vod:1', at: 0, progress }] })
    fireEvent.click(clearButton() ?? document.body)
    expect(onClearHistory).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Temizle' }))
    expect(onClearHistory).toHaveBeenCalledTimes(1)
  })

  it('has nothing to clear when nothing was watched, and says so in the list’s own words', () => {
    mount({ kind: 'history', title: 'Son izlenenler', empty: 'Henüz bir şey izlemedin.', items: [] })
    expect(clearButton()).toBeNull()
    expect(screen.getByText('Henüz bir şey izlemedin.')).toBeTruthy()
  })

  it('holds the place of a list that is still loading, and shows what it has already', () => {
    mount({ kind: 'people', title: 'Kişiler', items: [] }, true)
    expect(screen.getByLabelText('yükleniyor…').getAttribute('aria-busy')).toBe('true')
    cleanup()
    mount({ kind: 'people', title: 'Kişiler', items: [person] }, true)
    expect(screen.getByRole('button', { name: /Bir Oyuncu/ })).toBeTruthy()
  })
})
