// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { LanguageProvider } from '@/i18n'
import type { TmdbItem } from '@shared/types'
import { WeeklyTopTen } from './WeeklyTopTen'

const film = (id: number): TmdbItem => ({ id, kind: 'movie', title: `Film ${id}`, overview: '', poster: `/p${id}.jpg`, backdrop: null, year: '2024', rating: 7, genres: [] })
const FILMS = [film(1), film(2), film(3), film(4)]

const page = (items: TmdbItem[], loading: boolean, onOpen = vi.fn()): React.JSX.Element => (
  <LanguageProvider lang="tr">
    <WeeklyTopTen items={items} loading={loading} onOpen={onOpen} />
  </LanguageProvider>
)
const heading = (): HTMLElement | null => screen.queryByRole('heading', { name: 'Bu hafta ilk 10' })

class NoResizeObserver {
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
}

beforeEach(() => {
  vi.stubGlobal('ResizeObserver', NoResizeObserver)
  vi.stubGlobal('matchMedia', () => ({ matches: false }))
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('WeeklyTopTen', () => {
  it('ranks the titles and opens the one pressed', () => {
    const onOpen = vi.fn()
    render(page(FILMS, false, onOpen))
    expect(heading()).not.toBeNull()
    expect(['1', '2', '3', '4'].every((rank) => screen.queryByText(rank))).toBe(true)
    fireEvent.click(screen.getByRole('button', { name: /Film 3/ }))
    expect(onOpen).toHaveBeenCalledWith(FILMS[2])
  })

  it('holds its place only until the first answer', () => {
    const { rerender } = render(page([], true))
    expect(heading()).not.toBeNull()
    rerender(page([], false))
    expect(heading()).toBeNull()
    /* TMDB is asked again after a failure: nothing comes back until it has something. */
    rerender(page([], true))
    expect(heading()).toBeNull()
    rerender(page(FILMS, false))
    expect(heading()).not.toBeNull()
  })
})
