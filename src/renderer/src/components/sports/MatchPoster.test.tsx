// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { LanguageProvider } from '@/i18n'
import { boardEntries } from '@/lib/sportBoard'
import { competitionLocale } from '@/hooks/useCompetitionLabel'
import type { Match } from '@shared/types'
import { MatchPoster } from './MatchPoster'

afterEach(cleanup)

const local = (day: number, hour: number, minute = 0): number => new Date(2026, 11, day, hour, minute).getTime()
const NOW = local(20, 20, 30)

const game = (more: Partial<Match> = {}): Match => ({
  channelId: 1,
  channelName: 'TR: beIN SPORTS 1 ᴴᴰ',
  channelLogo: null,
  league: 'Süper Lig',
  leagueCountry: 'tr',
  home: 'Galatasaray',
  away: 'Fenerbahçe',
  start: local(20, 19, 23),
  stop: local(20, 21, 30),
  live: true,
  clock: { minute: 67, added: false },
  tag: 'live',
  sport: 'football',
  score: { home: '1', away: '1' },
  alternatives: [
    { channelId: 2, channelName: 'TR: TRT Spor' },
    { channelId: 3, channelName: 'PT: Sport TV 4' }
  ],
  ...more
})

function show(match: Match, lang: 'tr' | 'en' = 'tr') {
  const calls = { play: vi.fn(), remind: vi.fn(), channels: vi.fn() }
  const [entry] = boardEntries([match], NOW)
  if (!entry) throw new Error('no entry')
  render(
    <LanguageProvider lang={lang}>
      <div role="list">
        <MatchPoster entry={entry} now={NOW} badges={new Map()} reminded={false} onRemind={calls.remind} onPlay={calls.play} onChannels={calls.channels} />
      </div>
    </LanguageProvider>
  )
  return calls
}

describe('a match card', () => {
  it('shows a live game’s score and minute, its competition in capitals and its first channel, said in full', () => {
    const calls = show(game())
    expect(screen.getByText('1 – 1')).toBeTruthy()
    expect(screen.getByText("CANLI · 67'")).toBeTruthy()
    expect(screen.getByText('SÜPER LİG · TÜRKİYE')).toBeTruthy()
    const watch = screen.getByRole('button', { name: 'Galatasaray – Fenerbahçe, canlı 67. dakika, skor 1–1, beIN SPORTS 1 kanalında izle' })
    expect(watch.textContent).toBe('beIN SPORTS 1')
    fireEvent.click(watch)
    expect(calls.play).toHaveBeenCalledWith(expect.objectContaining({ home: 'Galatasaray' }), 1)
    fireEvent.click(screen.getByRole('button', { name: 'Galatasaray – Fenerbahçe kanalları' }))
    expect(calls.channels).toHaveBeenCalledTimes(1)
    expect(screen.getByText('+2')).toBeTruthy()
    // A game on now has no reminder.
    expect(screen.queryByRole('button', { name: /Hatırlat/ })).toBeNull()
  })

  it('says only that a game is on, and since when, when the feed does not tell its minute', () => {
    show(game({ clock: null }))
    expect(screen.getByText('1 – 1')).toBeTruthy()
    expect(screen.getByText('CANLI')).toBeTruthy()
    expect(screen.getByText('Başlangıç 19:23')).toBeTruthy()
    expect(screen.queryByText(/· İY|\d'/)).toBeNull()
    expect(screen.getByRole('button', { name: /canlı, başlangıç saati 19:23, skor 1–1/ })).toBeTruthy()
    cleanup()
    // Without a score the kick-off stands in the middle already.
    show(game({ clock: null, score: null }), 'en')
    expect(screen.getByText('19:23')).toBeTruthy()
    expect(screen.getByText('LIVE')).toBeTruthy()
    expect(screen.queryByText(/Kick-off/)).toBeNull()
  })

  it('does not call a game live that the feed still has not begun after its hour', () => {
    show(game({ clock: 'awaited', score: null }))
    expect(screen.getByText('19:23')).toBeTruthy()
    expect(screen.getByText('BAŞLAMASI BEKLENİYOR')).toBeTruthy()
    expect(screen.queryByText(/CANLI/)).toBeNull()
    expect(screen.getByRole('button', { name: /saat 19:23 maçının başlaması bekleniyor/ })).toBeTruthy()
    cleanup()
    show(game({ clock: 'awaited', score: null }), 'en')
    expect(screen.getByText('DUE TO START')).toBeTruthy()
  })

  it('shows a game to come by its kick-off, not started, with the reminder', () => {
    const calls = show(game({ start: local(20, 22, 45), stop: local(21, 0, 45), live: false, clock: null, tag: 'scheduled', score: null, alternatives: [] }))
    expect(screen.getByText('22:45')).toBeTruthy()
    expect(screen.getByText('BAŞLAMADI')).toBeTruthy()
    expect(screen.queryByText(/^\+/)).toBeNull()
    expect(screen.getByRole('button', { name: 'Galatasaray – Fenerbahçe, saat 22:45 başlayacak, beIN SPORTS 1 kanalında aç' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Hatırlat, Galatasaray – Fenerbahçe' }))
    expect(calls.remind).toHaveBeenCalledTimes(1)
  })

  it('shows a replay and when its game aired live', () => {
    show(game({ tag: 'replay', live: false, clock: null, start: local(20, 20), airedAt: local(19, 22, 45) }))
    expect(screen.getByText('TEKRAR YAYIN')).toBeTruthy()
    expect(screen.getByText('Canlısı dün 22:45')).toBeTruthy()
    expect(screen.getByRole('button', { name: /tekrar yayın, canlısı dün 22:45, beIN SPORTS 1 kanalında izle$/ })).toBeTruthy()
  })

  it('speaks English in the English interface, and names the sport when there is no competition', () => {
    show(game({ league: '', leagueCountry: null }), 'en')
    expect(screen.getByText("LIVE · 67'")).toBeTruthy()
    expect(screen.getByText('FOOTBALL')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Galatasaray – Fenerbahçe, live, minute 67, score 1–1, Watch on beIN SPORTS 1' })).toBeTruthy()
  })

  it('upper-cases a competition in its own language', () => {
    expect(competitionLocale('Premier League')).toBe('en')
    expect(competitionLocale('Serie A')).toBe('en')
    expect(competitionLocale('Süper Lig')).toBe('tr')
    expect(competitionLocale('2. Lig')).toBe('tr')
    expect(competitionLocale('Türkiye Kupası')).toBe('tr')
  })
})
