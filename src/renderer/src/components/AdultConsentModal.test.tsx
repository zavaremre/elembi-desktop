// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { LanguageProvider } from '@/i18n'
import { AdultConsentModal } from './AdultConsentModal'

afterEach(cleanup)

function open(lang: 'tr' | 'en' = 'tr'): { onConfirm: () => void; onDecline: () => void } {
  const onConfirm = vi.fn()
  const onDecline = vi.fn()
  render(
    <LanguageProvider lang={lang}>
      <AdultConsentModal onConfirm={onConfirm} onDecline={onDecline} />
    </LanguageProvider>
  )
  return { onConfirm, onDecline }
}

describe('AdultConsentModal', () => {
  it('asks in the decided words and starts on "Hayır"', () => {
    open()
    expect(screen.getByRole('alertdialog', { name: 'Yetişkin içerik' })).toBeTruthy()
    expect(screen.getByText('Bu bölüm yalnızca 18 yaşından büyükler içindir. 18 yaşından büyük müsünüz?')).toBeTruthy()
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Hayır' }))
  })

  it('shows the 18+ sign without saying it twice to a screen reader', () => {
    open()
    const sign = screen.getByText('18+').closest('svg')
    expect(sign?.getAttribute('aria-hidden')).toBe('true')
    expect(screen.getByRole('alertdialog').firstElementChild).toBe(sign)
  })

  it('answers "Hayır" on Esc, before any other Esc handler hears it', () => {
    const outside = vi.fn()
    window.addEventListener('keydown', outside)
    const { onConfirm, onDecline } = open()
    fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' })
    expect(onDecline).toHaveBeenCalledTimes(1)
    expect(onConfirm).not.toHaveBeenCalled()
    expect(outside).not.toHaveBeenCalled()
    window.removeEventListener('keydown', outside)
  })

  it('keeps focus between its two buttons', () => {
    open()
    const no = screen.getByRole('button', { name: 'Hayır' })
    const yes = screen.getByRole('button', { name: 'Evet, 18 yaşından büyüğüm' })
    fireEvent.keyDown(no, { key: 'Tab' })
    expect(document.activeElement).toBe(yes)
    fireEvent.keyDown(yes, { key: 'Tab' })
    expect(document.activeElement).toBe(no)
    fireEvent.keyDown(no, { key: 'Tab', shiftKey: true })
    expect(document.activeElement).toBe(yes)
  })

  it('confirms with the yes button, in English too', () => {
    const { onConfirm } = open('en')
    fireEvent.click(screen.getByRole('button', { name: "Yes, I'm over 18" }))
    expect(onConfirm).toHaveBeenCalledTimes(1)
    expect(screen.getByRole('button', { name: 'No' })).toBeTruthy()
  })
})
