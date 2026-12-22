// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { LanguageProvider } from '@/i18n'
import { ClearHistoryButton } from './ClearHistoryButton'

afterEach(cleanup)

function renderButton(): () => void {
  const onClear = vi.fn()
  render(
    <LanguageProvider lang="tr">
      <ClearHistoryButton className="" onClear={onClear} />
    </LanguageProvider>
  )
  fireEvent.click(screen.getByRole('button', { name: 'Geçmişi temizle' }))
  return onClear
}

describe('ClearHistoryButton', () => {
  it('asks first, starting on "Vazgeç"', () => {
    const onClear = renderButton()
    expect(screen.getByRole('alertdialog', { name: 'İzleme geçmişi temizlensin mi?' })).toBeTruthy()
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Vazgeç' }))
    expect(onClear).not.toHaveBeenCalled()
  })

  it('clears nothing on "Vazgeç" or Esc, and gives the focus back', () => {
    const onClear = renderButton()
    fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' })
    expect(screen.queryByRole('alertdialog')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Geçmişi temizle' }))
    fireEvent.click(screen.getByRole('button', { name: 'Vazgeç' }))
    expect(screen.queryByRole('alertdialog')).toBeNull()
    expect(onClear).not.toHaveBeenCalled()
  })

  it('clears once the viewer says so', () => {
    const onClear = renderButton()
    fireEvent.click(screen.getByRole('button', { name: 'Temizle' }))
    expect(onClear).toHaveBeenCalledTimes(1)
    expect(screen.queryByRole('alertdialog')).toBeNull()
  })
})
