// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { GuideStatus } from '@shared/guideStatus'
import { useGuideStatus } from './useGuideStatus'

const KEPT: GuideStatus = { fetchedAt: 1, endsAt: 9, failedAt: null, askableAt: 2, isDownloading: false }

describe('useGuideStatus', () => {
  let now = KEPT
  let settle: (status: GuideStatus) => void = () => undefined
  const iptv = {
    onHealth: () => () => undefined,
    health: () => new Promise(() => undefined),
    guideStatus: vi.fn((settled?: boolean) => (settled ? waiting() : Promise.resolve(now))),
    refreshGuide: vi.fn(() => {
      now = { ...now, isDownloading: true }
      return waiting()
    })
  }
  const waiting = (): Promise<GuideStatus> => new Promise((resolve) => (settle = resolve))

  beforeEach(() => {
    now = KEPT
    vi.clearAllMocks()
    vi.stubGlobal('elembi', { iptv })
  })
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('reads the kept guide and downloads nothing by itself', async () => {
    const onNewGuide = vi.fn()
    const { result } = renderHook(() => useGuideStatus(onNewGuide))
    await act(async () => undefined)
    expect(result.current.status).toEqual(KEPT)
    expect(iptv.refreshGuide).not.toHaveBeenCalled()
    expect(onNewGuide).not.toHaveBeenCalled()
  })

  it('shows a refresh under way, then its guide, and has the pages read it', async () => {
    const onNewGuide = vi.fn()
    const { result } = renderHook(() => useGuideStatus(onNewGuide))
    await act(async () => undefined)
    await act(async () => result.current.refresh())
    expect(result.current.status?.isDownloading).toBe(true)
    await act(async () => settle({ ...KEPT, fetchedAt: 5 }))
    expect(result.current.status).toEqual({ ...KEPT, fetchedAt: 5 })
    expect(onNewGuide).toHaveBeenCalledTimes(1)
  })

  it('follows a download a page asked for', async () => {
    now = { ...KEPT, fetchedAt: null, isDownloading: true }
    const { result } = renderHook(() => useGuideStatus(() => undefined))
    await act(async () => undefined)
    expect(result.current.status?.isDownloading).toBe(true)
    await act(async () => settle(KEPT))
    expect(result.current.status).toEqual(KEPT)
  })
})
