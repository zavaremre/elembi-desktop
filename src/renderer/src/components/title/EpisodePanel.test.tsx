// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { LanguageProvider } from '@/i18n'
import type { EpisodeLineView } from '@/lib/episodeLine'
import { EpisodePanel } from './EpisodePanel'

const line = (number: number, over: Partial<EpisodeLineView> = {}): EpisodeLineView => ({
  key: `series:${number}`,
  number,
  name: `Bölüm adı ${number}`,
  plot: '',
  still: null,
  length: '48 dk',
  share: 0,
  timeLeft: null,
  isWatched: false,
  onPlay: vi.fn(),
  ...over
})

const SEASONS = [
  { number: 1, label: '1. Sezon', count: 3 },
  { number: 2, label: '2. Sezon', count: 1 },
  { number: 3, label: '3. Sezon', count: 1 }
]

function open(over: Partial<React.ComponentProps<typeof EpisodePanel>> = {}): { onSeason: ReturnType<typeof vi.fn> } {
  const onSeason = vi.fn()
  render(
    <LanguageProvider lang="tr">
      <EpisodePanel
        seasons={SEASONS}
        active={1}
        onSeason={onSeason}
        episodes={[line(1, { isWatched: true, share: 1 }), line(2, { share: 0.5, timeLeft: '24 dk kaldı', plot: 'Bir özet.' }), line(3)]}
        currentKey="series:2"
        isLoading={false}
        empty="Bölüm yok"
        footer={<p>ayak</p>}
        {...over}
      />
    </LanguageProvider>
  )
  return { onSeason }
}

const row = (name: RegExp): HTMLElement => screen.getByRole('button', { name })

afterEach(cleanup)

describe('the episodes of a series', () => {
  it('checks what was seen, says what is left of the current one and how long the others are', () => {
    open()
    expect(row(/Bölüm adı 1/).textContent).not.toContain('48 dk')
    expect(row(/Bölüm adı 1/).querySelector('[aria-label="İzlendi"], [role="img"]')).not.toBeNull()
    expect(row(/Bölüm adı 2/).textContent).toContain('24 dk kaldı')
    expect(row(/Bölüm adı 2/).getAttribute('aria-current')).toBe('true')
    expect(row(/Bölüm adı 3/).textContent).toContain('48 dk')
    expect(row(/Bölüm adı 3/).getAttribute('aria-current')).toBeNull()
  })

  it('says the number once in a season without names, and beside every name in one with some', () => {
    open({ episodes: [line(1, { name: null }), line(2, { name: null })] })
    expect(row(/^1\. Bölüm/).textContent).toBe('1. Bölüm48 dk')
    cleanup()
    open({ episodes: [line(1, { name: null }), line(2, { name: 'Pilot' })] })
    expect(row(/1\. Bölüm/).textContent).toBe('11. Bölüm48 dk')
    expect(row(/Pilot/).textContent).toBe('2Pilot48 dk')
  })

  it('shows each episode’s picture, which says nothing of its own to a screen reader', () => {
    open({ episodes: [line(1, { still: 'https://image.test/1.jpg' }), line(2), line(3, { still: 'https://image.test/3.jpg' })] })
    expect(row(/Bölüm adı 1/).querySelector('img')?.getAttribute('src')).toBe('https://image.test/1.jpg')
    expect(row(/Bölüm adı 1/).querySelector('img')?.alt).toBe('')
    /* One without a picture keeps its place, so the names stand in one line. */
    expect(row(/Bölüm adı 2/).querySelector('img')).toBeNull()
    expect(row(/Bölüm adı 2/).querySelector('.still')).not.toBeNull()
  })

  it('has no frames in a season without pictures', () => {
    open()
    expect(screen.getByRole('list', { name: '1. Sezon bölümleri' }).querySelector('.still')).toBeNull()
  })

  it('keeps the plot in the row’s tooltip', () => {
    open()
    expect(row(/Bölüm adı 2/).title).toBe('Bölüm adı 2\n\nBir özet.')
    expect(row(/Bölüm adı 3/).title).toBe('Bölüm adı 3')
  })

  it('opens at the current episode', () => {
    const boxes = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      return this.tagName === 'UL' ? new DOMRect(0, 100, 300, 200) : this.hasAttribute('aria-current') ? new DOMRect(0, 900, 300, 40) : new DOMRect()
    })
    open()
    /* Its middle (920) comes to the list's middle (200). */
    expect(screen.getByRole('list', { name: '1. Sezon bölümleri' }).scrollTop).toBe(720)
    boxes.mockRestore()
  })

  it('walks the rows with the arrow keys and stays inside them', () => {
    open()
    row(/Bölüm adı 1/).focus()
    fireEvent.keyDown(document.activeElement ?? document.body, { key: 'ArrowUp' })
    expect(document.activeElement).toBe(row(/Bölüm adı 1/))
    fireEvent.keyDown(document.activeElement ?? document.body, { key: 'ArrowDown' })
    expect(document.activeElement).toBe(row(/Bölüm adı 2/))
    fireEvent.keyDown(document.activeElement ?? document.body, { key: 'End' })
    expect(document.activeElement).toBe(row(/Bölüm adı 3/))
    fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Home' })
    expect(document.activeElement).toBe(row(/Bölüm adı 1/))
  })

  it('only lists episodes there is nothing to play of', () => {
    open({ episodes: [line(1, { onPlay: null })], currentKey: null })
    expect(screen.queryByRole('button', { name: /Bölüm adı 1/ })).toBeNull()
    expect(screen.getByText('Bölüm adı 1')).toBeTruthy()
  })

  it('says it could not read them, and asks again when pressed', () => {
    const onRetry = vi.fn()
    open({ episodes: [], error: 'Sunucu yanıt vermiyor', onRetry })
    expect(screen.getByRole('alert').textContent).toContain('Sunucu yanıt vermiyor')
    fireEvent.click(screen.getByRole('button', { name: 'Tekrar dene' }))
    expect(onRetry).toHaveBeenCalledTimes(1)
  })

  it('says there are none', () => {
    open({ episodes: [], seasons: [] })
    expect(screen.getByText('Bölüm yok')).toBeTruthy()
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('cannot be asked again while it reads', () => {
    open({ episodes: [], seasons: [], isLoading: true, error: null })
    expect(screen.getByRole('status').textContent).toBe('bölümler yükleniyor…')
    expect(screen.queryByRole('button')).toBeNull()
  })
})

describe('the season', () => {
  const picker = (): HTMLElement => screen.getByRole('button', { name: 'Sezon seç: 1. Sezon' })
  const options = (): HTMLElement => screen.getByRole('listbox', { name: 'Sezonlar' })
  const active = (): string | undefined => document.getElementById(options().getAttribute('aria-activedescendant') ?? '')?.textContent ?? undefined

  it('is only its name when there is one', () => {
    open({ seasons: SEASONS.slice(0, 1) })
    expect(screen.getByRole('heading', { name: /1\. Sezon/ })).toBeTruthy()
    expect(screen.queryByRole('button', { name: /Sezon seç/ })).toBeNull()
  })

  it('is picked with the mouse', () => {
    const { onSeason } = open()
    fireEvent.click(picker())
    expect(screen.getByRole('option', { selected: true }).textContent).toContain('1. Sezon')
    fireEvent.click(screen.getByRole('option', { name: /3\. Sezon/ }))
    expect(onSeason).toHaveBeenCalledWith(3)
    expect(screen.queryByRole('listbox')).toBeNull()
    expect(document.activeElement).toBe(picker())
  })

  it('is picked with the keys a listbox promises', () => {
    const { onSeason } = open()
    fireEvent.keyDown(picker(), { key: 'ArrowDown' })
    expect(document.activeElement).toBe(options())
    expect(active()).toContain('1. Sezon')
    fireEvent.keyDown(options(), { key: 'End' })
    expect(active()).toContain('3. Sezon')
    fireEvent.keyDown(options(), { key: 'ArrowDown' })
    expect(active()).toContain('3. Sezon')
    fireEvent.keyDown(options(), { key: 'ArrowUp' })
    fireEvent.keyDown(options(), { key: 'Enter' })
    expect(onSeason).toHaveBeenCalledWith(2)
  })

  it('closes on Esc without choosing, and Esc goes no further', () => {
    const onWindow = vi.fn()
    window.addEventListener('keydown', onWindow)
    const { onSeason } = open()
    fireEvent.click(picker())
    fireEvent.keyDown(options(), { key: 'Escape' })
    expect(screen.queryByRole('listbox')).toBeNull()
    expect(document.activeElement).toBe(picker())
    expect(onSeason).not.toHaveBeenCalled()
    expect(onWindow).not.toHaveBeenCalled()
    window.removeEventListener('keydown', onWindow)
  })

  it('closes when the press lands elsewhere', () => {
    open()
    fireEvent.click(picker())
    fireEvent.pointerDown(document.body)
    expect(screen.queryByRole('listbox')).toBeNull()
  })
})
