// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { LanguageProvider } from '@/i18n'
import { PosterCard } from './PosterCard'

const mount = (props: Partial<React.ComponentProps<typeof PosterCard>> = {}): void => {
  render(
    <LanguageProvider lang="tr">
      <PosterCard title="Night.Train.2019.1080p.WEB-DL.x264-YIFY" image={null} kind="vod" onOpen={() => {}} {...props} />
    </LanguageProvider>
  )
}

describe('PosterCard', () => {
  afterEach(cleanup)

  it('draws a title without artwork as a typographic poster with its cleaned name, once', () => {
    mount()
    const art = screen.getByRole('img', { name: 'Night Train' })
    expect(art.textContent).toContain('Film · 2019')
    expect(art.textContent).toContain('Night Train')
    /* The line under the card keeps its place but is hidden, so the name is not read or seen twice. */
    expect(screen.getByText('Night Train', { selector: 'div' }).className).toContain('invisible')
  })

  it('draws nothing while the artwork is still being looked up', () => {
    mount({ pending: true })
    expect(screen.queryByRole('img', { name: 'Night Train' })).toBeNull()
  })

  it('shows the picture and the name under it when there is artwork, and the poster if it will not load', () => {
    mount({ image: 'https://image.example/poster.jpg' })
    const picture = screen.getByRole('img', { name: 'Night Train' })
    expect(picture.tagName).toBe('IMG')
    expect(screen.getByText('Night Train', { selector: 'div' }).className).not.toContain('invisible')
    fireEvent.error(picture)
    expect(screen.getByRole('img', { name: 'Night Train' }).tagName).toBe('DIV')
    expect(screen.getByText('Night Train', { selector: 'div' }).className).toContain('invisible')
  })

  it('gives what the list is ordered by a line of its own, which is read with the card', () => {
    mount({ image: 'https://image.example/poster.jpg', rating: 7, meta: '2019 · Dram', figure: '60 bin $' })
    expect(screen.getByRole('button', { name: /7,0 2019 · Dram 60 bin \$$/ })).toBeTruthy()
    expect(screen.getByText('60 bin $').className).toBe('card-meta')
  })

  it('says what it is in a mixed row, and in which language', () => {
    mount({ image: 'https://image.example/poster.jpg', badge: 'Dizi', audio: 'dub' })
    expect(screen.getByText('Dizi').className).toContain('card-badge')
    expect(screen.getByText('Dublaj').className).toContain('card-badge')
  })

  it('has a heart only where the title can be kept, and the heart does not open the card', () => {
    const onOpen = vi.fn()
    const onToggleFavorite = vi.fn()
    mount({ onOpen, onToggleFavorite, favorite: false })
    fireEvent.click(screen.getByRole('button', { name: 'Favorilere ekle' }))
    expect(onToggleFavorite).toHaveBeenCalledTimes(1)
    expect(onOpen).not.toHaveBeenCalled()
    cleanup()
    mount()
    expect(screen.queryByRole('button', { name: 'Favorilere ekle' })).toBeNull()
  })
})
