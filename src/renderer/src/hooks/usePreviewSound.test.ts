// @vitest-environment jsdom
import { cleanup, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { PlayerMode } from '@/components/Player'
import { usePreviewSound } from './usePreviewSound'

interface Props {
  targetKey: string
  mode: PlayerMode
}

function sound(initialProps: Props) {
  const setMuted = vi.fn<(isMuted: boolean) => void>()
  const hook = renderHook(
    ({ targetKey, mode }: Props) =>
      usePreviewSound({ targetKey, isPreview: mode === 'preview', isFull: mode === 'full', setMuted }),
    { initialProps }
  )
  return { ...hook, setMuted }
}

describe('the sound of a preview', () => {
  afterEach(cleanup)

  it('is off for each channel picked, and comes with the full view', () => {
    const { rerender, setMuted } = sound({ targetKey: 'live:1', mode: 'preview' })
    rerender({ targetKey: 'live:2', mode: 'preview' })
    expect(setMuted.mock.calls).toEqual([[true], [true]])
    rerender({ targetKey: 'live:2', mode: 'full' })
    expect(setMuted).toHaveBeenLastCalledWith(false)
  })

  it('stays on the way back from full', () => {
    const { rerender, setMuted } = sound({ targetKey: 'live:1', mode: 'full' })
    rerender({ targetKey: 'live:1', mode: 'preview' })
    expect(setMuted).not.toHaveBeenCalled()
  })

  it('follows the viewer once they pressed the button', () => {
    const { rerender, result, setMuted } = sound({ targetKey: 'live:1', mode: 'preview' })
    result.current.release()
    rerender({ targetKey: 'live:1', mode: 'full' })
    expect(setMuted.mock.calls).toEqual([[true]])
  })

  it('comes for the next title opened in full after a silent preview', () => {
    const { rerender, setMuted } = sound({ targetKey: 'live:1', mode: 'preview' })
    rerender({ targetKey: 'vod:4', mode: 'full' })
    expect(setMuted).toHaveBeenLastCalledWith(false)
  })
})
