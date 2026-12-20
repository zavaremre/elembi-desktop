// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/i18n', () => ({
  useT: () => (key: string, vars?: Record<string, string | number>) => (vars ? `${key}:${Object.values(vars).join(',')}` : key)
}))
const { PageProblem } = await import('./PageProblem')

const NOW = 1_800_000_000_000

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(NOW)
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

const input = (over: Partial<Parameters<typeof PageProblem>[0]['input']> = {}): Parameters<typeof PageProblem>[0]['input'] => ({
  line: { state: 'ok' },
  online: true,
  catalogueError: null,
  ...over
})

describe('PageProblem', () => {
  it('says cut logins once, big, with both buttons, the countdown out of the live region and focus on the strong button', () => {
    const update = vi.fn()
    const retry = vi.fn()
    render(
      <PageProblem
        input={input({ line: { state: 'unreachable', until: NOW + 90_000, hint: 'credentials' }, catalogueError: 'held' })}
        actions={{ update, retryLine: retry, refresh: vi.fn() }}
      />
    )
    const region = screen.getByRole('status')
    expect(region.textContent).toBe('line.hint.titleline.hint.body')
    expect(screen.getByRole('heading', { level: 1, name: 'line.hint.title' })).toBeTruthy()
    expect(screen.getAllByRole('button').map((button) => button.textContent)).toEqual(['line.update', 'common.retry'])
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'line.update' }))
    const again = screen.getByRole('button', { name: 'common.retry' }) as HTMLButtonElement
    expect(again.disabled).toBe(true)
    expect(screen.getByText('line.hint.wait:1:30')).toBeTruthy()
    expect(screen.getByText('line.hint.waitMinutes:2')).toBeTruthy()
    expect(region.contains(screen.getByText('line.hint.wait:1:30'))).toBe(false)

    act(() => void vi.advanceTimersByTime(90_000))
    expect(again.disabled).toBe(false)
    expect(screen.queryByText(/line\.hint\.wait/)).toBeNull()
    /* The live region is not touched by the clock: heard once. */
    expect(screen.getByRole('status').textContent).toBe('line.hint.titleline.hint.body')
    fireEvent.click(again)
    expect(retry).toHaveBeenCalledOnce()
    fireEvent.click(screen.getByRole('button', { name: 'line.update' }))
    expect(update).toHaveBeenCalledOnce()
  })

  it('holds "Tekrar dene" through an outage’s pause, then offers it and moves focus to it when focus was nowhere', () => {
    const refresh = vi.fn()
    render(<PageProblem input={input({ line: { state: 'unreachable', until: NOW + 5_000 }, catalogueError: 'held' })} actions={{ refresh }} />)
    expect(screen.getByRole('heading', { name: 'problem.unreachable.title' })).toBeTruthy()
    const held = screen.getByRole('button', { name: 'common.retry' }) as HTMLButtonElement
    expect(held.disabled).toBe(true)
    expect(document.activeElement).toBe(document.body)

    act(() => void vi.advanceTimersByTime(5_000))
    expect(screen.getByRole('heading', { name: 'toast.failed' })).toBeTruthy()
    expect(screen.getByText('problem.waitOver')).toBeTruthy()
    const retry = screen.getByRole('button', { name: 'common.retry' }) as HTMLButtonElement
    expect(retry.disabled).toBe(false)
    expect(document.activeElement).toBe(retry)
    fireEvent.click(retry)
    expect(refresh).toHaveBeenCalledOnce()
  })

  it('does not take focus from a field someone is typing in', () => {
    const field = document.createElement('input')
    document.body.append(field)
    field.focus()
    render(<PageProblem input={input({ catalogueError: 'Sağlayıcıya bağlantı reddedildi' })} actions={{ refresh: vi.fn() }} />)
    expect(document.activeElement).toBe(field)
    field.remove()
  })

  it('shows a failed list in the main process’s words with a retry', () => {
    render(<PageProblem input={input({ catalogueError: 'Sağlayıcıya bağlantı reddedildi' })} actions={{ refresh: vi.fn() }} />)
    expect(screen.getByRole('status').textContent).toBe('toast.failedSağlayıcıya bağlantı reddedildi')
    expect(screen.getAllByRole('button').map((button) => button.textContent)).toEqual(['common.retry'])
  })

  it('has no button during a block or offline', () => {
    render(<PageProblem input={input({ line: { state: 'blocked', until: NOW + 600_000 } })} actions={{ refresh: vi.fn(), update: vi.fn() }} />)
    expect(screen.getByRole('heading', { name: 'problem.blocked.title' })).toBeTruthy()
    expect(screen.getByText('line.hint.wait:10:00')).toBeTruthy()
    expect(screen.queryAllByRole('button')).toHaveLength(0)
    cleanup()
    render(<PageProblem input={input({ online: false, line: { state: 'ok', hint: 'credentials' } })} actions={{ update: vi.fn(), retryLine: vi.fn() }} />)
    expect(screen.getByRole('status').textContent).toBe('problem.offline.titleproblem.offline.body')
    expect(screen.queryAllByRole('button')).toHaveLength(0)
  })

  it('leaves out a button the page gives no action for (TMDB’s own page)', () => {
    render(<PageProblem input={input({ tmdbError: 'Afiş ve özetler şu an getirilemiyor' })} actions={{}} />)
    expect(screen.getByRole('heading', { name: 'problem.tmdb.title' })).toBeTruthy()
    expect(screen.getByText('Afiş ve özetler şu an getirilemiyor')).toBeTruthy()
    expect(screen.queryAllByRole('button')).toHaveLength(0)
  })
})
