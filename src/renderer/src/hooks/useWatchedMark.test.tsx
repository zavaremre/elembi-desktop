// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { VodItem } from '@shared/types'
import { useWatchedMark, type WatchedMarkState } from './useWatchedMark'

const film = (id: number): VodItem => ({ id, kind: 'vod', name: `Örnek ${id}`, cover: null, rating: null, group: 'Paket', country: null, audio: null, added: 0 })
const COPIES = [film(1), film(2)]

function open(finished: string[], runtime: number | null = 120): { result: { current: WatchedMarkState }; store: Record<string, ReturnType<typeof vi.fn>>; onChange: ReturnType<typeof vi.fn> } {
  const store = { markUnplayedWatched: vi.fn(async () => undefined), unmarkWatched: vi.fn(async () => undefined) }
  const onChange = vi.fn()
  vi.stubGlobal('elembi', { store })
  const { result } = renderHook(() =>
    useWatchedMark({ versions: COPIES, chosen: COPIES[0], finished: new Set(finished), image: '/a.jpg', runtime, onChange })
  )
  return { result, store, onChange }
}

const press = (result: { current: WatchedMarkState }): Promise<void> => act(async () => result.current.toggle())

afterEach(() => vi.unstubAllGlobals())

describe('a film’s "İzledim"', () => {
  it('marks the chosen copy with the film’s length, then tells the page', async () => {
    const { result, store, onChange } = open([])
    expect(result.current.isWatched).toBe(false)
    await press(result)
    expect(store.markUnplayedWatched).toHaveBeenCalledWith(
      expect.objectContaining({ key: 'vod:1', kind: 'vod', id: 1, title: 'Örnek 1', image: '/a.jpg', duration: 7200 })
    )
    expect(onChange).toHaveBeenCalledTimes(1)
  })

  it('still writes a finished row for a film whose length nobody knows', async () => {
    const { result, store } = open([], null)
    await press(result)
    expect(store.markUnplayedWatched).toHaveBeenCalledWith(expect.objectContaining({ duration: 1 }))
  })

  it('is on when another copy was watched, and taking it back clears every copy', async () => {
    const { result, store } = open(['vod:1', 'vod:2', 'vod:9'])
    expect(result.current.isWatched).toBe(true)
    await press(result)
    expect(store.unmarkWatched.mock.calls).toEqual([['vod:1'], ['vod:2']])
    expect(store.markUnplayedWatched).not.toHaveBeenCalled()
  })

  it('does not tell the page of a mark that could not be written', async () => {
    const { result, store, onChange } = open([])
    store.markUnplayedWatched.mockRejectedValueOnce(new Error('disk'))
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    await press(result)
    expect(onChange).not.toHaveBeenCalled()
    expect(warn).toHaveBeenCalled()
    warn.mockRestore()
  })
})
