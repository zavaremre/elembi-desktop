// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/i18n', () => ({
  useT: () => (key: string, vars?: Record<string, string | number>) => (vars ? `${key}:${Object.values(vars).join(',')}` : key)
}))
const { LineNotice } = await import('./LineNotice')

const NOW = 1_800_000_000_000

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(NOW)
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

describe('LineNotice after cut logins', () => {
  it('says the password may have changed, with the way out first and the retry waiting out the pause', () => {
    const update = vi.fn()
    const retry = vi.fn()
    render(
      <LineNotice health={{ state: 'unreachable', until: NOW + 90_000, hint: 'credentials' }} onUpdateDetails={update} onRetry={retry} />
    )
    expect(screen.getByText('line.hint.title')).toBeTruthy()
    expect(screen.getByText('line.hint.body')).toBeTruthy()
    expect(screen.getAllByRole('button').map((button) => button.textContent)).toEqual(['line.update', 'common.retry'])
    const again = screen.getByRole('button', { name: 'common.retry' }) as HTMLButtonElement
    expect(again.disabled).toBe(true)
    expect(screen.getByText('line.hint.wait:1:30')).toBeTruthy()
    /* Read out by the minute, not every second. */
    expect(screen.getByText('line.hint.waitMinutes:2')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'line.update' }))
    expect(update).toHaveBeenCalledOnce()

    act(() => void vi.advanceTimersByTime(90_000))
    expect(again.disabled).toBe(false)
    expect(screen.queryByText(/line\.hint\.wait/)).toBeNull()
    fireEvent.click(again)
    expect(retry).toHaveBeenCalledOnce()
  })

  it('stays once the pause is over, never wording a block or an outage', () => {
    render(<LineNotice health={{ state: 'ok', hint: 'credentials' }} onUpdateDetails={() => undefined} onRetry={() => undefined} />)
    expect(screen.getByText('line.hint.title')).toBeTruthy()
    expect((screen.getByRole('button', { name: 'common.retry' }) as HTMLButtonElement).disabled).toBe(false)
    cleanup()
    render(
      <LineNotice health={{ state: 'blocked', until: NOW + 600_000, hint: 'credentials' }} onUpdateDetails={() => undefined} onRetry={() => undefined} />
    )
    expect(screen.getByText('line.hint.title')).toBeTruthy()
    expect(screen.queryByText(/line\.blocked/)).toBeNull()
  })

  it('keeps the notices it had: nothing for a plain outage, the block countdown and the refused password', () => {
    const { container } = render(
      <LineNotice health={{ state: 'unreachable', until: NOW + 90_000 }} onUpdateDetails={() => undefined} onRetry={() => undefined} />
    )
    expect(container.textContent).toBe('')
    cleanup()
    render(<LineNotice health={{ state: 'badCredentials' }} onUpdateDetails={() => undefined} onRetry={() => undefined} />)
    expect(screen.getByText('line.badCredentials')).toBeTruthy()
    expect(screen.getAllByRole('button').map((button) => button.textContent)).toEqual(['line.update'])
  })
})

describe('LineNotice offline', () => {
  it('says no internet instead of what the line says, with nothing to press', () => {
    render(
      <LineNotice
        health={{ state: 'unreachable', until: NOW + 90_000, hint: 'credentials' }}
        offline
        onUpdateDetails={() => undefined}
        onRetry={() => undefined}
      />
    )
    expect(screen.getByText('problem.offline.title')).toBeTruthy()
    expect(screen.getByText('problem.offline.notice')).toBeTruthy()
    expect(screen.queryByText('line.hint.title')).toBeNull()
    expect(screen.queryAllByRole('button')).toHaveLength(0)
  })
})
