// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { LanguageProvider } from '@/i18n'
import type { Channel, Match } from '@shared/types'
import { SportsPage } from './SportsPage'

/** A time on the 17th, or [day] days after it, in the viewer's own time zone. */
const at = (hour: number, minute = 0, day = 0): number => new Date(2026, 11, 17 + day, hour, minute).getTime()
const NOW = at(19, 30)
const HOUR = 3_600_000

const game = (home: string, start: number, more: Partial<Match> = {}): Match => ({
  channelId: 1,
  channelName: 'TR: Saha 1 HD',
  channelLogo: null,
  league: 'Süper Lig',
  home,
  away: `${home} Rakip`,
  start,
  stop: start + 2 * HOUR,
  live: false,
  clock: null,
  tag: 'scheduled',
  sport: 'football',
  ...more
})
const replay = (home: string, start: number): Match => game(home, start, { tag: 'replay' })

const channel = (id: number, name: string, group: string): Channel => ({
  id,
  num: id,
  name,
  logo: null,
  group,
  epgId: null,
  country: null,
  url: `http://panel.test/${id}`,
  archive: false
})
const CHANNELS = [channel(1, 'Saha 1', '[TR] Spor'), channel(2, 'Saha 2', '[TR] Spor'), channel(3, 'Deniz TV', '[TR] Ulusal')]

const LIVE = game('Kartallar', at(18, 20), {
  verified: true,
  clock: { minute: 67, added: false },
  score: { home: '2', away: '1' },
  alternatives: [{ channelId: 7, channelName: 'TR: Saha 7' }]
})
const EVENING = [
  game('Marmara', at(20)),
  game('Toros', at(20, 30)),
  game('Bozkır', at(21), { sport: 'basketball', league: 'BSL' }),
  game('Liman', at(21, 45)),
  game('Ova', at(22)),
  game('Yayla', at(23))
]

const calls = { onPlayMatch: vi.fn(), onPlayChannel: vi.fn(), onSeeChannels: vi.fn(), onRetry: vi.fn() }
const toggle = vi.fn()

type Props = Parameters<typeof SportsPage>[0]
const show = (matches: Match[], props: Partial<Props> = {}, lang: 'tr' | 'en' = 'tr'): void => {
  render(
    <LanguageProvider lang={lang}>
      <div id="page">
        <SportsPage
          matches={matches}
          channels={CHANNELS}
          loading={false}
          hasFailed={false}
          reminders={{ has: () => false, toggle }}
          teamBadges={new Map()}
          credits={[]}
          {...calls}
          {...props}
        />
      </div>
    </LanguageProvider>
  )
}
const feature = (): HTMLElement => screen.getByRole('article')
/** The home sides of the cards in a list, in the order they are drawn. */
const homesIn = (name: string): string[] =>
  within(screen.getByRole('list', { name }))
    .getAllByRole('listitem')
    .map((card) => /(\S+) – /.exec(card.querySelector('button')?.getAttribute('aria-label') ?? '')?.[1] ?? '')
const chip = (name: RegExp): HTMLElement => within(screen.getByRole('group', { name: 'Maçları süz' })).getByRole('button', { name })
const view = (name: string): HTMLElement => within(screen.getByRole('group', { name: 'Gün ve tekrarlar' })).getByRole('button', { name })

describe('SportsPage', () => {
  beforeEach(() => {
    vi.useFakeTimers({ now: NOW })
    vi.stubGlobal('innerWidth', 1440)
    vi.stubGlobal('ResizeObserver', class {
      observe(): void {}
      disconnect(): void {}
    })
    vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener: () => undefined, removeEventListener: () => undefined }))
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(900)
    /* Not in jsdom. */
    Element.prototype.scrollIntoView = vi.fn()
    Element.prototype.scrollBy = vi.fn()
    HTMLElement.prototype.showPopover = vi.fn()
    HTMLElement.prototype.hidePopover = vi.fn()
  })
  afterEach(() => {
    cleanup()
    vi.clearAllMocks()
    vi.restoreAllMocks()
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  describe('the large card', () => {
    it('leads with the live game, its minute and its score, and opens its channel', () => {
      show([...EVENING, LIVE])
      expect(within(feature()).getByRole('heading').textContent).toBe('Kartallar – Kartallar Rakip, Skor 2–1')
      expect(within(feature()).getByText('67. dakika')).toBeTruthy()
      expect(within(feature()).getByText('CANLI')).toBeTruthy()
      fireEvent.click(within(feature()).getByRole('button', { name: "Saha 1'de izle" }))
      expect(calls.onPlayMatch).toHaveBeenCalledWith(expect.objectContaining({ home: 'Kartallar', channelId: 1 }))
    })

    it('gives a live game its kick-off, and no minute or score, where the feed has none', () => {
      show([game('Kartallar', at(18, 20))])
      expect(within(feature()).getByRole('heading').textContent).toBe('Kartallar – Kartallar Rakip, 18:20')
      expect(within(feature()).getByText('CANLI')).toBeTruthy()
      expect(feature().textContent).not.toMatch(/dakika|\d–\d/)
    })

    it('shows the next game with its time and a bell when none is on now', () => {
      show(EVENING)
      expect(within(feature()).getByRole('heading').textContent).toBe('Marmara – Marmara Rakip, 20:00')
      expect(within(feature()).getByText('30 dk sonra')).toBeTruthy()
      expect(within(feature()).queryByText('CANLI')).toBeNull()
      expect(within(feature()).getByRole('button', { name: "Saha 1'de aç" })).toBeTruthy()
      fireEvent.click(within(feature()).getByRole('button', { name: /Marmara – Marmara Rakip/ }))
      expect(toggle).toHaveBeenCalledWith(expect.objectContaining({ channelId: 1, start: at(20) }))
    })

    it('opens the other channels of the game, and plays the one chosen', () => {
      show([LIVE])
      fireEvent.click(within(feature()).getByRole('button', { name: /^Diğer kanal 1/ }))
      /* A popover jsdom cannot open, so the menu stays out of its accessible tree. */
      fireEvent.click(screen.getByRole('menuitem', { name: /Saha 7/, hidden: true }))
      expect(calls.onPlayMatch).toHaveBeenCalledWith(expect.objectContaining({ home: 'Kartallar', channelId: 7 }))
    })
  })

  describe('the next games', () => {
    it('lists five with how soon they start, and opens a game’s channel', () => {
      show([LIVE, ...EVENING])
      const card = screen.getByRole('region', { name: 'Sıradaki maçlar' })
      expect(within(card).getAllByRole('listitem')).toHaveLength(5)
      expect(within(card).getAllByRole('listitem')[0]?.textContent).toContain('Saha 1, 30 dk sonra')
      fireEvent.click(within(card).getByRole('button', { name: /^Toros – Toros Rakip, saat 20:30/ }))
      expect(calls.onPlayMatch).toHaveBeenCalledWith(expect.objectContaining({ home: 'Toros' }))
    })

    it('opens the rest of the day with "Tümü", whatever sport and view were chosen, and takes the keyboard there', () => {
      show([LIVE, ...EVENING])
      fireEvent.click(chip(/^Basketbol/))
      fireEvent.click(view('Tekrarlar'))
      fireEvent.click(screen.getByRole('button', { name: 'Tümü: Sıradaki maçlar' }))
      act(() => void vi.advanceTimersToNextFrame())
      expect(view('Bugün').getAttribute('aria-pressed')).toBe('true')
      expect(chip(/^Tümü/).getAttribute('aria-pressed')).toBe('true')
      expect(screen.getByRole('button', { name: /^Daha az/ }).getAttribute('aria-expanded')).toBe('true')
      expect(document.activeElement?.textContent).toBe('Bu akşam')
    })

    it('goes on to tomorrow with "Tümü" once nothing is left of the day', () => {
      show([LIVE, game('Yarınki', at(20, 0, 1))])
      fireEvent.click(screen.getByRole('button', { name: 'Tümü: Sıradaki maçlar' }))
      expect(view('Yarın').getAttribute('aria-pressed')).toBe('true')
    })

    it('leaves the whole band to the large card when nothing is next', () => {
      show([LIVE])
      expect(screen.queryByRole('region', { name: 'Sıradaki maçlar' })).toBeNull()
    })
  })

  describe('the games of the day', () => {
    it('shows those on now, one line of those to come and the replays apart', () => {
      show([LIVE, ...EVENING, replay('Bant', at(20, 15))])
      expect(homesIn('Şimdi canlı')).toEqual(['Kartallar'])
      expect(homesIn('Bu akşam')).toHaveLength(4)
      expect(homesIn('Tekrarlar')).toEqual(['Bant'])
      expect(chip(/^Tümü, 7 maç/)).toBeTruthy()
    })

    it('puts today’s replays right under the games, above the channels', () => {
      show([LIVE, ...EVENING, replay('Bant', at(20, 15)), replay('Yarınki bant', at(9, 0, 1))])
      expect(homesIn('Tekrarlar')).toEqual(['Bant'])
      const headings = screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent)
      const order = ['Şimdi canlı', 'Bu akşam', 'Tekrarlar', 'Spor kanalları'].map((title) => headings.findIndex((text) => text?.startsWith(title)))
      expect(order).toEqual([...order].sort((a, b) => a - b))
      expect(order).not.toContain(-1)
    })

    it('has no block of replays when the day has none left', () => {
      show([LIVE, replay('Yarınki bant', at(9, 0, 1))])
      expect(screen.queryByRole('heading', { name: 'Tekrarlar' })).toBeNull()
    })

    it('counts and shows the chosen sport only, and goes back to all with a second press', () => {
      show([LIVE, ...EVENING])
      expect(chip(/^Futbol, 6 maç, 1 canlı/)).toBeTruthy()
      fireEvent.click(chip(/^Basketbol, 1 maç/))
      expect(homesIn('Bu akşam')).toEqual(['Bozkır'])
      expect(screen.queryByRole('heading', { name: 'Şimdi canlı' })).toBeNull()
      expect(within(feature()).getByRole('heading').textContent).toContain('Kartallar')
      fireEvent.click(chip(/^Basketbol, 1 maç/))
      expect(homesIn('Şimdi canlı')).toEqual(['Kartallar'])
    })

    it('keeps a replay out of tomorrow and lists it under its own view', () => {
      show([LIVE, game('Yarınki', at(20, 0, 1)), replay('Bant', at(9, 0, 1))])
      fireEvent.click(view('Yarın'))
      expect(screen.getByText('Yarınki')).toBeTruthy()
      expect(screen.queryByText('Bant')).toBeNull()
      fireEvent.click(view('Tekrarlar'))
      expect(screen.getByText('Bant')).toBeTruthy()
      expect(screen.queryByText('Yarınki')).toBeNull()
    })

    it('says so when a view has no games', () => {
      show([LIVE])
      fireEvent.click(view('Yarın'))
      expect(screen.getByText('Rehberde bu gün için maç yok.')).toBeTruthy()
      fireEvent.click(view('Tekrarlar'))
      expect(screen.getByText('Rehberde tekrar yayın yok.')).toBeTruthy()
    })
  })

  it('has the home sport channels in a row, each opening its channel, and the way to all of them', () => {
    show([LIVE])
    fireEvent.click(screen.getByRole('button', { name: 'Saha 2' }))
    expect(calls.onPlayChannel).toHaveBeenCalledWith(CHANNELS[1])
    expect(screen.queryByRole('button', { name: 'Deniz TV' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: /Tümünü gör.*Spor kanalları|Spor kanalları.*Tümünü gör/ }))
    expect(calls.onSeeChannels).toHaveBeenCalled()
  })

  it('names every channel under its logo, as channels of one broadcaster share theirs', () => {
    show([LIVE])
    for (const name of ['Saha 1', 'Saha 2']) {
      expect(within(screen.getByRole('button', { name })).getByText(name)).toBeTruthy()
    }
  })

  it('says the guide has no games, with the channels still there', () => {
    show([])
    expect(screen.getByText('Rehberde maç yok')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Saha 1' })).toBeTruthy()
    expect(screen.queryByRole('group', { name: 'Gün ve tekrarlar' })).toBeNull()
  })

  it('offers another try when the games could not be read', () => {
    show([], { hasFailed: true })
    expect(screen.getByText('Maçlar yüklenemedi')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Tekrar dene' }))
    expect(calls.onRetry).toHaveBeenCalled()
  })

  it('stands as its skeleton until the games are first read, and keeps them while they are read again', () => {
    show([], { loading: true })
    expect(screen.queryByText('Rehberde maç yok')).toBeNull()
    cleanup()
    show([LIVE], { loading: true })
    expect(feature()).toBeTruthy()
  })

  it('reads the same in English', () => {
    show([LIVE, ...EVENING], {}, 'en')
    expect(within(feature()).getByText('67 min')).toBeTruthy()
    expect(within(feature()).getByRole('button', { name: 'Watch on Saha 1' })).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'Tonight' })).toBeTruthy()
  })

  describe('the line of its sources', () => {
    const CREDITS = [
      { name: 'Kaynak Bir', url: 'https://bir.example' },
      { name: 'Kaynak İki', url: 'https://iki.example' }
    ]
    const line = (name: string): HTMLElement | null => screen.getByRole('link', { name }).closest('p')

    it('names them at the page’s end, each a link to its page', () => {
      show([LIVE, replay('Bant', at(20, 15))], { credits: CREDITS })
      expect(line('Kaynak Bir')?.textContent).toBe('Kaynak: Kaynak Bir, Kaynak İki')
      expect(screen.getByRole('link', { name: 'Kaynak İki' }).getAttribute('href')).toBe('https://iki.example')
      expect(screen.getAllByRole('list').every((list) => list.compareDocumentPosition(line('Kaynak Bir') as Node) & Node.DOCUMENT_POSITION_FOLLOWING)).toBe(true)
      cleanup()
      show([LIVE], { credits: CREDITS.slice(0, 1) }, 'en')
      expect(line('Kaynak Bir')?.textContent).toBe('Source: Kaynak Bir')
    })

    it('is there with no game to show, and gone without a source', () => {
      show([], { credits: CREDITS })
      expect(line('Kaynak Bir')).toBeTruthy()
      cleanup()
      show([LIVE])
      expect(screen.queryByText(/Kaynak:/)).toBeNull()
    })
  })
})
