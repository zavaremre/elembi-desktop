// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { LanguageProvider } from '@/i18n'
import { TitleReminderDialog } from './TitleReminderDialog'

const at = (day: number, hour: number, minute = 0): number => new Date(2026, 5, day, hour, minute).getTime()

function ask(keptAt: number | null = null) {
  const on = { onSave: vi.fn(), onRemove: vi.fn(), onCancel: vi.fn() }
  render(
    <LanguageProvider lang="tr">
      <TitleReminderDialog title="Kayıp Orman" keptAt={keptAt} {...on} />
    </LanguageProvider>
  )
  return on
}

const button = (name: string | RegExp): HTMLElement => screen.getByRole('button', { name })
const pick = (list: RegExp, option: string): void => {
  fireEvent.click(button(list))
  fireEvent.click(screen.getByRole('option', { name: option }))
}

describe('TitleReminderDialog', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(at(1, 12, 5))
  })
  afterEach(() => {
    cleanup()
    vi.useRealTimers()
  })

  it('offers this evening at nine and keeps it with one press', () => {
    const { onSave } = ask()
    expect(screen.getByRole('dialog', { name: 'Ne zaman hatırlatalım?' })).toBeTruthy()
    expect(document.activeElement).toBe(button('Hatırlatıcı kur'))
    fireEvent.click(button('Hatırlatıcı kur'))
    expect(onSave).toHaveBeenCalledWith(at(1, 21))
  })

  it('keeps the day and the hour that were picked', () => {
    const { onSave } = ask()
    pick(/^Tarih/, 'Yarın')
    pick(/^Saat/, '18:45')
    fireEvent.click(button('Hatırlatıcı kur'))
    expect(onSave).toHaveBeenCalledWith(at(2, 18, 45))
  })

  it('never offers an hour that has passed, also when the day goes back to today', () => {
    const { onSave } = ask()
    pick(/^Tarih/, 'Yarın')
    pick(/^Saat/, '08:00')
    pick(/^Tarih/, 'Bugün')
    fireEvent.click(button('Hatırlatıcı kur'))
    expect(onSave).toHaveBeenCalledWith(at(1, 12, 15))
  })

  it('starts from the time already set, which can be taken off', () => {
    const { onSave, onRemove } = ask(at(3, 20, 30))
    fireEvent.click(button('Güncelle'))
    expect(onSave).toHaveBeenCalledWith(at(3, 20, 30))
    fireEvent.click(button('Kaldır'))
    expect(onRemove).toHaveBeenCalled()
  })

  it('leaves it as it was on Esc, which first closes a list that is open', () => {
    const { onCancel } = ask()
    fireEvent.click(button(/^Saat/))
    fireEvent.keyDown(screen.getByRole('listbox'), { key: 'Escape' })
    expect(screen.queryByRole('listbox')).toBeNull()
    expect(onCancel).not.toHaveBeenCalled()
    fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' })
    expect(onCancel).toHaveBeenCalled()
  })
})
