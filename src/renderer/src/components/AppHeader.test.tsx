// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { LanguageProvider } from '@/i18n'
import { AppHeader } from './AppHeader'

class NoResizeObserver {
  observe(): void {}
  disconnect(): void {}
}

const mount = (props: Partial<React.ComponentProps<typeof AppHeader>> = {}): void => {
  render(
    <LanguageProvider lang="tr">
      <AppHeader section="home" onSection={() => {}} onSearch={() => {}} canGoBack={false} onBack={() => {}} {...props} />
    </LanguageProvider>
  )
}

describe('AppHeader', () => {
  beforeEach(() => vi.stubGlobal('ResizeObserver', NoResizeObserver))
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('opens the search page from the field, named as the icon was', () => {
    const onSearch = vi.fn()
    mount({ onSearch })
    const field = screen.getByRole('button', { name: 'Ara veya sor' })
    expect(field.textContent).toBe('Ara')
    expect(field.getAttribute('aria-current')).toBeNull()
    fireEvent.click(field)
    expect(onSearch).toHaveBeenCalledTimes(1)
  })

  it('marks the field while the search page is open', () => {
    mount({ section: 'find' })
    expect(screen.getByRole('button', { name: 'Ara veya sor' }).getAttribute('aria-current')).toBe('page')
  })
})
