// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { LanguageProvider } from '@/i18n'
import { LineFullModal } from './LineFullModal'

afterEach(cleanup)

function open(lang: 'tr' | 'en' = 'tr'): { onTryAnyway: () => void; onDismiss: () => void } {
  const onTryAnyway = vi.fn()
  const onDismiss = vi.fn()
  render(
    <LanguageProvider lang={lang}>
      <LineFullModal others={1} max={1} onTryAnyway={onTryAnyway} onDismiss={onDismiss} />
    </LanguageProvider>
  )
  return { onTryAnyway, onDismiss }
}

describe('LineFullModal', () => {
  it('says where the line is open, with the count, and starts on "Tamam"', () => {
    open()
    expect(screen.getByRole('alertdialog', { name: 'Hat kullanımda' })).toBeTruthy()
    expect(screen.getByText('Hattın şu an başka bir cihazda açık (1/1). Orada kapatınca burada izleyebilirsin.')).toBeTruthy()
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Tamam' }))
  })

  it('answers "Tamam" on Esc, before any other Esc handler hears it', () => {
    const outside = vi.fn()
    window.addEventListener('keydown', outside)
    const { onTryAnyway, onDismiss } = open()
    fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' })
    expect(onDismiss).toHaveBeenCalledTimes(1)
    expect(onTryAnyway).not.toHaveBeenCalled()
    expect(outside).not.toHaveBeenCalled()
    window.removeEventListener('keydown', outside)
  })

  it('keeps focus between its two buttons', () => {
    open()
    const ok = screen.getByRole('button', { name: 'Tamam' })
    const anyway = screen.getByRole('button', { name: 'Yine de dene' })
    fireEvent.keyDown(ok, { key: 'Tab' })
    expect(document.activeElement).toBe(anyway)
    fireEvent.keyDown(anyway, { key: 'Tab' })
    expect(document.activeElement).toBe(ok)
  })

  it('plays anyway with "Try anyway" in English', () => {
    const { onTryAnyway } = open('en')
    expect(screen.getByText('Your line is open on another device right now (1/1). Close it there to watch here.')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Try anyway' }))
    expect(onTryAnyway).toHaveBeenCalledTimes(1)
    expect(screen.getByRole('button', { name: 'OK' })).toBeTruthy()
  })
})
