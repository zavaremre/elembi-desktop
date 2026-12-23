// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { LanguageProvider } from '@/i18n'
import { ShareButton } from './ShareButton'
import { ToastContext } from './toast/ToastContext'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

function share(text: string, copied = true): { copyText: ReturnType<typeof vi.fn>; toast: ReturnType<typeof vi.fn> } {
  const copyText = vi.fn().mockResolvedValue(copied)
  const toast = vi.fn()
  vi.stubGlobal('elembi', { app: { copyText } })
  render(
    <LanguageProvider lang="tr">
      <ToastContext.Provider value={toast}>
        <ShareButton text={text} />
      </ToastContext.Provider>
    </LanguageProvider>
  )
  fireEvent.click(screen.getByRole('button', { name: 'Paylaş' }))
  return { copyText, toast }
}

describe('ShareButton', () => {
  it('copies the text and says so', async () => {
    const { copyText, toast } = share('Sintel (2010)')
    expect(copyText).toHaveBeenCalledWith('Sintel (2010)')
    await vi.waitFor(() => expect(toast).toHaveBeenCalledWith('Kopyalandı, istediğin yere yapıştırabilirsin'))
  })

  it('cuts a text the clipboard bridge would refuse', () => {
    const { copyText } = share('a'.repeat(4000))
    expect(copyText.mock.calls[0]?.[0]).toHaveLength(1501)
  })

  it('stays quiet when nothing was copied', async () => {
    const { copyText, toast } = share('Sintel', false)
    await copyText.mock.results[0]?.value
    expect(toast).not.toHaveBeenCalled()
  })
})
