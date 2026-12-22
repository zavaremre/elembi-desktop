// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { HERO_ROTATE_MS } from '@/hooks/useHeroRotation'
import { LanguageProvider } from '@/i18n'
import type { HeroSlide } from '@/lib/heroSlides'
import { Hero } from './Hero'

const slide = (id: number): HeroSlide => ({
  id,
  kind: 'movie',
  title: `Title ${id}`,
  originalTitle: `Title ${id}`,
  overview: 'Plot.',
  poster: null,
  backdrop: null,
  logo: null,
  year: '2020',
  rating: 7.8,
  runtime: 120,
  genres: ['Drama']
} as unknown as HeroSlide)

function Harness({ logo = null }: { logo?: string | null }): React.JSX.Element {
  const [index, setIndex] = useState(0)
  const [stopped, setStopped] = useState(false)
  return (
    <LanguageProvider lang="tr">
      <Hero
        items={[slide(1), slide(2), slide(3)].map((item) => ({ ...item, logo }))}
        loading={false}
        onPlay={() => {}}
        onOpen={() => {}}
        paused={false}
        slide={index}
        onSlide={setIndex}
        stopped={stopped}
        onStopped={setStopped}
        isNarrow
      />
    </LanguageProvider>
  )
}

const stubMotion = (isReduced: boolean): void => {
  vi.stubGlobal('matchMedia', () => ({ matches: isReduced, addEventListener: () => {}, removeEventListener: () => {} }))
}

describe('Hero', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    stubMotion(false)
  })
  afterEach(() => {
    cleanup()
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  const advance = (ms: number): void => {
    act(() => {
      vi.advanceTimersByTime(ms)
    })
  }

  it('stands still once paused, and turns again when resumed', () => {
    render(<Harness />)
    advance(HERO_ROTATE_MS)
    expect(screen.getByText('2 / 3')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Öne çıkanları durdur' }))
    advance(HERO_ROTATE_MS * 3)
    expect(screen.getByText('2 / 3')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Öne çıkanları sürdür' }))
    advance(HERO_ROTATE_MS)
    expect(screen.getByText('3 / 3')).toBeTruthy()
  })

  it('shows the name when the logo cannot be drawn', () => {
    render(<Harness logo="/title.svg" />)
    expect(screen.queryByRole('heading')).toBeNull()
    fireEvent.error(screen.getByRole('img', { name: 'Title 1' }))
    expect(screen.getByRole('heading', { name: 'Title 1' })).toBeTruthy()
  })

  it('has nothing to pause with reduced motion, and the arrows still work', () => {
    stubMotion(true)
    render(<Harness />)
    expect(screen.queryByRole('button', { name: 'Öne çıkanları durdur' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Sonraki öne çıkan' }))
    expect(screen.getByText('2 / 3')).toBeTruthy()
  })
})
