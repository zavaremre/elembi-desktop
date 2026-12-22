// @vitest-environment jsdom
import { act, renderHook, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { makeT } from '@/i18n'
import { useWatchHistory } from './useWatchHistory'

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

function start(api: { setWatchHistory?: () => Promise<boolean>; clearHistory?: () => Promise<boolean> }) {
  vi.stubGlobal('elembi', { app: { setWatchHistory: api.setWatchHistory }, store: { clearHistory: api.clearHistory } })
  const reload = vi.fn()
  return { reload, hook: renderHook(() => useWatchHistory(true, reload, makeT('tr'))) }
}

describe('useWatchHistory', () => {
  it('switches the history off and has the rows read again', async () => {
    const { reload, hook } = start({ setWatchHistory: async () => false })
    expect(hook.result.current.isKept).toBe(true)
    act(() => hook.result.current.setKept(false))
    expect(hook.result.current.isKept).toBe(false)
    await waitFor(() => expect(reload).toHaveBeenCalledTimes(1))
  })

  it('goes back to the old answer when the setting cannot be saved', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const { reload, hook } = start({ setWatchHistory: () => Promise.reject(new Error('disk full')) })
    act(() => hook.result.current.setKept(false))
    await waitFor(() => expect(hook.result.current.isKept).toBe(true))
    expect(reload).not.toHaveBeenCalled()
  })

  it('reads the rows again after clearing', async () => {
    const { reload, hook } = start({ clearHistory: async () => true })
    act(() => hook.result.current.clear())
    await waitFor(() => expect(reload).toHaveBeenCalledTimes(1))
  })
})
