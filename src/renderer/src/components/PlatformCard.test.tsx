// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { LanguageProvider } from '@/i18n'
import { PlatformCard } from './PlatformCard'

afterEach(cleanup)

const tileOf = (name: string, categories: string[], logo: string | null = null): HTMLElement => {
  render(
    <LanguageProvider lang="tr">
      <PlatformCard name={name} count={12} logo={logo} categories={categories} onClick={() => {}} />
    </LanguageProvider>
  )
  const tile = screen.getByRole('button', { name: new RegExp(name) }).querySelector<HTMLElement>('.lift')
  if (!tile) throw new Error('no tile')
  return tile
}

describe('PlatformCard', () => {
  it('puts a known service’s logo on its own colours', () => {
    const tile = tileOf('Disney+', ['DISNEY+ TR'])
    expect(tile.style.backgroundImage).toContain('linear-gradient')
    expect(tile.querySelector('img')).toBeTruthy()
  })

  it('keeps the neutral tile for a service without a brand colour, with its icon or else its name', () => {
    expect(tileOf('Yerel Platform', ['YEREL PLATFORM']).style.backgroundImage).toBe('')
    expect(screen.getAllByText('Yerel Platform')).toHaveLength(2)
    cleanup()
    expect(tileOf('Yerel Platform', ['YEREL PLATFORM'], 'https://image.example/icon.png').querySelector('img')).toBeTruthy()
  })
})
