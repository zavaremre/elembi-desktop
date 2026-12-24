// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { LanguageProvider } from '@/i18n'
import { DeleteDataPage } from './DeleteDataPage'

const ROW = 'Bağlantıyı kaldır ve verileri sil'

describe('DeleteDataPage', () => {
  const steps: string[] = []
  const forgetEverything = vi.fn<() => Promise<boolean>>()
  const onClearHistory = vi.fn()
  const row = (): HTMLElement => screen.getByRole('group', { name: ROW })
  const ask = (): HTMLElement => {
    fireEvent.click(within(row()).getByRole('button', { name: 'Sil' }))
    return screen.getByRole('alertdialog', { name: 'Her şey silinsin mi?' })
  }

  beforeEach(() => {
    steps.length = 0
    forgetEverything.mockImplementation(async () => {
      steps.push('deleted')
      return true
    })
    vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    vi.stubGlobal('elembi', { app: { forgetEverything } })
    render(
      <LanguageProvider lang="tr">
        <DeleteDataPage
          onClearHistory={onClearHistory}
          closePlayer={() => steps.push('player closed')}
          onForgotten={() => steps.push('started over')}
          onBack={vi.fn()}
        />
      </LanguageProvider>
    )
  })
  afterEach(() => {
    cleanup()
    vi.clearAllMocks()
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  it('asks first, starting on "Vazgeç", and deletes nothing on it', () => {
    const dialog = ask()
    expect(document.activeElement).toBe(within(dialog).getByRole('button', { name: 'Vazgeç' }))
    fireEvent.click(within(dialog).getByRole('button', { name: 'Vazgeç' }))
    expect(screen.queryByRole('alertdialog')).toBeNull()
    expect(steps).toEqual([])
  })

  it('closes the player, deletes, then starts over', async () => {
    const dialog = ask()
    await act(async () => void fireEvent.click(within(dialog).getByRole('button', { name: 'Sil' })))
    expect(steps).toEqual(['player closed', 'deleted', 'started over'])
  })

  it.each([
    ['something is left on the disk', async () => false],
    ['the deletion breaks off', async () => Promise.reject(new Error('EBUSY'))]
  ])('stays and says so when %s', async (_when, answer) => {
    forgetEverything.mockImplementation(answer)
    const dialog = ask()
    await act(async () => void fireEvent.click(within(dialog).getByRole('button', { name: 'Sil' })))
    expect(steps).toEqual(['player closed'])
    expect(within(row()).getByText(/^Bazı dosyalar silinemedi/)).toBeTruthy()
    expect(within(row()).getByRole('button', { name: 'Sil' }).hasAttribute('disabled')).toBe(false)
  })

  it('clears the history alone', () => {
    fireEvent.click(screen.getByRole('button', { name: 'Temizle' }))
    fireEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Temizle' }))
    expect(onClearHistory).toHaveBeenCalledTimes(1)
    expect(forgetEverything).not.toHaveBeenCalled()
  })
})
