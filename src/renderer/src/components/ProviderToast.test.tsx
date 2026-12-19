// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/i18n', () => ({ useT: () => (key: string) => key }))
const { ProviderToast } = await import('./ProviderToast')

afterEach(cleanup)

const counts = { channels: 120, movies: 40, series: 10 }
const props = { status: null, error: null, counts, onRetry: () => undefined, onOpenSettings: () => undefined }

describe('ProviderToast', () => {
  it('shows nothing for a working connection, also while a loaded catalogue reloads', () => {
    const { container, rerender } = render(<ProviderToast {...props} loading={false} />)
    expect(container.textContent).toBe('')
    rerender(<ProviderToast {...props} loading />)
    expect(container.textContent).toBe('')
  })

  it('shows the first load and a failure', () => {
    const { rerender } = render(<ProviderToast {...props} counts={{ channels: 0, movies: 0, series: 0 }} loading />)
    expect(screen.getByText('toast.connecting')).toBeTruthy()
    rerender(<ProviderToast {...props} loading={false} error="Sağlayıcıya bağlantı yanıt gelmeden kapandı" />)
    expect(screen.getByText('toast.failed')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'common.retry' })).toBeTruthy()
  })
})
