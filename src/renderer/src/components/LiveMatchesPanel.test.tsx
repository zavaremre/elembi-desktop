// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { LanguageProvider } from '@/i18n'
import type { Match } from '@shared/types'
import { LiveMatchesPanel } from './LiveMatchesPanel'

const match = (id: number, more: Partial<Match> = {}): Match => ({
  channelId: id,
  channelName: `Channel ${id}`,
  channelLogo: null,
  league: 'League',
  home: `Home ${id}`,
  away: `Away ${id}`,
  start: 0,
  stop: 1,
  live: true,
  clock: { minute: 67, added: false },
  tag: 'live',
  sport: 'football',
  score: { home: '2', away: '1' },
  ...more
})

const mount = (matches: Match[], props: Partial<React.ComponentProps<typeof LiveMatchesPanel>> = {}): void => {
  render(
    <LanguageProvider lang="tr">
      <LiveMatchesPanel matches={matches} loading={false} badges={new Map()} onPlay={() => {}} onSeeAll={() => {}} {...props} />
    </LanguageProvider>
  )
}

const cards = (): HTMLElement[] => screen.getAllByRole('button').filter((button) => !button.getAttribute('aria-label')?.startsWith('Tümünü'))

const stubWindow = (isLow: boolean): void => {
  vi.stubGlobal('matchMedia', () => ({ matches: isLow, addEventListener: () => {}, removeEventListener: () => {} }))
}

describe('LiveMatchesPanel', () => {
  beforeEach(() => stubWindow(false))
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('shows three of the matches on now and says how many there are', () => {
    const onSeeAll = vi.fn()
    mount([1, 2, 3, 4].map((id) => match(id)), { onSeeAll })
    expect(cards()).toHaveLength(3)
    expect(screen.getByText('4 canlı')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Tümünü gör: Şu an canlı maçlar' }))
    expect(onSeeAll).toHaveBeenCalledTimes(1)
  })

  it('has room for two in a low, wide window', () => {
    stubWindow(true)
    mount([1, 2, 3].map((id) => match(id)))
    expect(cards()).toHaveLength(2)
  })

  it('names a card by its teams, score, minute and channel, and opens that match', () => {
    const onPlay = vi.fn()
    const shown = match(1, { alternatives: [{ channelId: 9, channelName: 'Other' }] })
    mount([shown], { onPlay })
    const card = cards()[0]
    expect(card.getAttribute('aria-label')).toBe("Home 1 2 – 1 Away 1, League, 67', Channel 1")
    expect(card.textContent).toContain('+1 kanal')
    fireEvent.click(card)
    expect(onPlay).toHaveBeenCalledWith(shown)
  })

  it('says half-time in words, and only that a match is on when the feed has no clock', () => {
    mount([match(1, { clock: 'halftime' }), match(2, { clock: null, score: null })])
    expect(cards()[0].textContent).toContain('Devre arası')
    expect(cards()[1].getAttribute('aria-label')).toBe('Home 2 – Away 2, League, CANLI, Channel 2')
  })

  it('does not call a game live that the feed still has not begun', () => {
    mount([match(1, { clock: 'awaited', score: null })])
    expect(cards()[0].getAttribute('aria-label')).toBe('Home 1 – Away 1, League, BAŞLAMASI BEKLENİYOR, Channel 1')
    expect(cards()[0].textContent).not.toContain('CANLI')
  })

  it('holds its place while the matches load', () => {
    mount([], { loading: true })
    expect(screen.getByRole('region', { name: 'Şu an canlı maçlar' }).getAttribute('aria-busy')).toBe('true')
    expect(screen.queryAllByRole('button')).toHaveLength(0)
  })
})
