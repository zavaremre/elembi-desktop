// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { LanguageProvider } from '@/i18n'
import { Row } from './Row'

/* jsdom lays nothing out: a rail is given its two widths, and scrolling is only recorded. */
const layout = { scrollWidth: 0, clientWidth: 0 }
const scrollBy = vi.fn()

class NoResizeObserver {
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
}

beforeEach(() => {
  vi.stubGlobal('ResizeObserver', NoResizeObserver)
  vi.stubGlobal('matchMedia', () => ({ matches: false }))
  vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockImplementation(() => layout.scrollWidth)
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(() => layout.clientWidth)
  HTMLElement.prototype.scrollBy = scrollBy as unknown as typeof HTMLElement.prototype.scrollBy
})

afterEach(() => {
  cleanup()
  scrollBy.mockReset()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

const mount = (props: Partial<React.ComponentProps<typeof Row>> = {}): HTMLElement => {
  const { container } = render(
    <LanguageProvider lang="tr">
      <Row title="Popüler Filmler" {...props}>
        <span>Kart</span>
      </Row>
    </LanguageProvider>
  )
  const rail = container.querySelector<HTMLElement>('.scroller')
  if (!rail) throw new Error('no rail')
  return rail
}

const arrow = (name: 'Geri' | 'İleri'): HTMLButtonElement => screen.getByRole('button', { name: `Popüler Filmler: ${name} kaydır` })

describe('Row', () => {
  it('has no arrows when every card fits, and no "Tümünü gör" without anywhere to go', () => {
    Object.assign(layout, { scrollWidth: 800, clientWidth: 800 })
    mount({ note: 'TMDB' })
    expect(screen.getByRole('heading', { name: 'Popüler Filmler' })).toBeTruthy()
    expect(screen.getByText('TMDB')).toBeTruthy()
    expect(screen.queryByRole('button')).toBeNull()
  })

  it('moves its rail by the arrows in the heading, each one off at its own end', () => {
    Object.assign(layout, { scrollWidth: 2000, clientWidth: 1000 })
    const rail = mount()
    expect(arrow('Geri').disabled).toBe(true)
    expect(arrow('İleri').disabled).toBe(false)

    fireEvent.click(arrow('İleri'))
    expect(scrollBy).toHaveBeenCalledWith({ left: 1000, behavior: 'smooth' })

    vi.useFakeTimers()
    rail.scrollLeft = 1000
    fireEvent.scroll(rail)
    act(() => vi.runAllTimers())
    vi.useRealTimers()
    expect(arrow('Geri').disabled).toBe(false)
    expect(arrow('İleri').disabled).toBe(true)
  })

  it('moves by as many whole cards as it shows', () => {
    Object.assign(layout, { scrollWidth: 2000, clientWidth: 1000 })
    /* Cards 230 wide with 20 between them: four are whole in 1000. */
    vi.spyOn(HTMLElement.prototype, 'offsetLeft', 'get').mockImplementation(function (this: HTMLElement) {
      return Array.from(this.parentElement?.children ?? []).indexOf(this) * 250
    })
    const { container } = render(
      <LanguageProvider lang="tr">
        <Row title="Popüler Filmler">
          {['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'].map((name) => (
            <span key={name}>{name}</span>
          ))}
        </Row>
      </LanguageProvider>
    )
    expect(container.querySelector('.scroller')).toBeTruthy()
    fireEvent.click(arrow('İleri'))
    expect(scrollBy).toHaveBeenCalledWith({ left: 1000, behavior: 'smooth' })

    layout.clientWidth = 990
    fireEvent.click(arrow('İleri'))
    expect(scrollBy).toHaveBeenLastCalledWith({ left: 750, behavior: 'smooth' })
  })

  it('stays at its start when a card arrives in front, and where the viewer left it otherwise', async () => {
    Object.assign(layout, { scrollWidth: 2000, clientWidth: 1000 })
    const rail = mount()
    /* As a browser does it: after a change the rail snaps back to the card it was resting on. */
    const arriveInFront = async (): Promise<void> => {
      rail.insertBefore(document.createElement('span'), rail.firstChild)
      rail.scrollLeft += 329
      await act(async () => {})
    }
    await arriveInFront()
    expect(rail.scrollLeft).toBe(0)

    vi.useFakeTimers()
    rail.scrollLeft = 500
    fireEvent.scroll(rail)
    act(() => vi.runAllTimers())
    vi.useRealTimers()
    await arriveInFront()
    expect(rail.scrollLeft).toBe(829)
  })

  it('jumps instead of sliding when the system asks for less motion', () => {
    Object.assign(layout, { scrollWidth: 2000, clientWidth: 1000 })
    vi.stubGlobal('matchMedia', () => ({ matches: true }))
    mount()
    fireEvent.click(arrow('İleri'))
    expect(scrollBy).toHaveBeenCalledWith({ left: 1000, behavior: 'auto' })
  })

  it('opens the whole list from the heading, and from a last card where the row asks for one', () => {
    Object.assign(layout, { scrollWidth: 800, clientWidth: 800 })
    const onSeeAll = vi.fn()
    mount({ onSeeAll })
    fireEvent.click(screen.getByRole('button', { name: 'Tümünü gör: Popüler Filmler' }))
    expect(onSeeAll).toHaveBeenCalledTimes(1)
    cleanup()

    mount({ onSeeAll, endCard: true })
    const buttons = screen.getAllByRole('button', { name: 'Tümünü gör: Popüler Filmler' })
    expect(buttons).toHaveLength(2)
    fireEvent.click(buttons[1])
    expect(onSeeAll).toHaveBeenCalledTimes(2)
  })
})
