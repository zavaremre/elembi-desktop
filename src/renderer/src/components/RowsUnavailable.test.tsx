// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/i18n', () => ({
  useT: () => (key: string, vars?: Record<string, string | number>) => (key === 'locale' ? 'tr-TR' : vars ? `${key}:${Object.values(vars).join(',')}` : key)
}))
const { RowsUnavailable } = await import('./RowsUnavailable')

afterEach(cleanup)

describe('RowsUnavailable', () => {
  it('names every row gone for the reason once, and the reason once, as one quiet line', () => {
    const { container } = render(
      <RowsUnavailable titles={['Popüler Filmler', 'Popüler Diziler']} message="Afiş ve özetler şu an getirilemiyor. Biraz sonra kendiliğinden tekrar denenecek" />
    )
    expect(container.querySelectorAll('p')).toHaveLength(1)
    expect(container.textContent).toBe(
      'rows.unavailable:Popüler Filmler ve Popüler Diziler Afiş ve özetler şu an getirilemiyor. Biraz sonra kendiliğinden tekrar denenecek.'
    )
    expect(screen.queryByRole('status')).toBeNull()
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('does not add a second full stop', () => {
    const { container } = render(<RowsUnavailable titles={['Popüler Diziler']} message="TMDB tarafında sorun var." />)
    expect(container.textContent).toBe('rows.unavailable:Popüler Diziler TMDB tarafında sorun var.')
  })
})
