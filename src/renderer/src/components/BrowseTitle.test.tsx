// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { BrowseTitle } from './BrowseTitle'

afterEach(cleanup)

describe('BrowseTitle', () => {
  it('shows a service by its logo, read out as its name, with the count beside it', () => {
    render(<BrowseTitle title="Netflix" mark={{ src: 'netflix.svg', ratio: 3.7 }} count="44 içerik" />)
    const heading = screen.getByRole('heading', { level: 1, name: 'Netflix' })
    const logo = screen.getByRole('img', { name: 'Netflix' })
    expect(heading.contains(logo)).toBe(true)
    expect(logo.getAttribute('src')).toBe('netflix.svg')
    expect(heading.textContent).toBe('')
    expect(screen.getByText('44 içerik')).toBeTruthy()
  })

  it('sizes the logo by its shape in the page unit, with a floor in pixels', () => {
    render(<BrowseTitle title="Disney+" mark={{ src: 'disney.svg', ratio: 1.83 }} count={null} />)
    expect(screen.getByRole('img', { name: 'Disney+' }).style.height).toBe('max(36px, calc(var(--u) * 56))')
  })

  it('brings a wide logo down so it weighs the same as a square one', () => {
    render(<BrowseTitle title="Netflix" mark={{ src: 'netflix.svg', ratio: 3.7 }} count={null} />)
    expect(screen.getByRole('img', { name: 'Netflix' }).style.height).toBe('max(32px, calc(var(--u) * 50))')
  })

  it('writes the name when there is no logo', () => {
    render(<BrowseTitle title="Apple TV+" mark={null} count="12 içerik" />)
    expect(screen.getByRole('heading', { level: 1, name: 'Apple TV+' }).textContent).toBe('Apple TV+')
    expect(screen.queryByRole('img')).toBeNull()
    expect(screen.getByText('12 içerik')).toBeTruthy()
  })

  it('leaves the count out while the page loads', () => {
    const { container } = render(<BrowseTitle title="Netflix" mark={{ src: 'netflix.svg', ratio: 3.7 }} count={null} />)
    expect(container.querySelectorAll('span')).toHaveLength(0)
  })
})
