// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { LanguageProvider } from '@/i18n'
import { SearchScopeChips, type SearchScope } from './SearchScopeChips'

afterEach(cleanup)

function show(scope: SearchScope, lang: 'tr' | 'en' = 'tr'): ReturnType<typeof vi.fn> {
  const onPick = vi.fn()
  render(
    <LanguageProvider lang={lang}>
      <SearchScopeChips scope={scope} onPick={onPick} />
    </LanguageProvider>
  )
  return onPick
}

describe('SearchScopeChips', () => {
  it('offers Tümü · Film · Dizi · Oyuncu as toggle buttons, the current one pressed', () => {
    show('movie')
    const names = screen.getAllByRole('button').map((button) => button.textContent)
    expect(names).toEqual(['Tümü', 'Film', 'Dizi', 'Oyuncu'])
    expect(screen.getByRole('button', { name: 'Film' }).getAttribute('aria-pressed')).toBe('true')
    expect(screen.getByRole('button', { name: 'Oyuncu' }).getAttribute('aria-pressed')).toBe('false')
  })

  it('names them in English too', () => {
    show('all', 'en')
    expect(screen.getAllByRole('button').map((button) => button.textContent)).toEqual(['All', 'Films', 'Series', 'People'])
  })

  it('picks a scope by click, and each chip takes keyboard focus', () => {
    const onPick = show('all')
    const people = screen.getByRole('button', { name: 'Oyuncu' })
    people.focus()
    expect(document.activeElement).toBe(people)
    fireEvent.click(people)
    expect(onPick).toHaveBeenCalledWith('person')
  })
})
