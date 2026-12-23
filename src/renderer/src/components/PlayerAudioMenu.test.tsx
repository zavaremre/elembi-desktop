// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { LanguageProvider } from '@/i18n'
import type { AudioDelay } from '@/hooks/useAudioDelay'
import type { PlayerEngine } from '@/hooks/usePlayerEngine'
import { PlayerAudioMenu } from './PlayerAudioMenu'

afterEach(cleanup)

const TURKISH = { id: 0, label: 'Turkish' }
const ENGLISH = { id: 1, label: 'English' }

function setup(over: Partial<PlayerEngine>, delayOver: Partial<AudioDelay> = {}) {
  const engine = { mode: 'remux', audioTracks: [TURKISH, ENGLISH], audioTrack: 0, setAudioTrack: vi.fn(), ...over } as unknown as PlayerEngine
  const delay: AudioDelay = { ms: 0, available: true, nudge: vi.fn(), reset: vi.fn(), ...delayOver }
  render(
    <LanguageProvider lang="en">
      <PlayerAudioMenu engine={engine} delay={delay} />
    </LanguageProvider>
  )
  return { engine, delay }
}

describe('PlayerAudioMenu', () => {
  it('changes the language, and leaves the one that plays alone', () => {
    const { engine } = setup({})
    fireEvent.click(screen.getByRole('radio', { name: 'Turkish' }))
    expect(engine.setAudioTrack).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('radio', { name: 'English' }))
    expect(engine.setAudioTrack).toHaveBeenCalledWith(1)
    expect(screen.getByText(/restarts the stream/)).toBeTruthy()
  })

  it('names the only language and says that it is the only one', () => {
    const { engine } = setup({ audioTracks: [ENGLISH], audioTrack: -1 })
    const only = screen.getByRole('radio', { name: 'English' })
    expect(only.getAttribute('aria-checked')).toBe('true')
    fireEvent.click(only)
    expect(engine.setAudioTrack).not.toHaveBeenCalled()
    expect(screen.getByText('This file carries one audio track.')).toBeTruthy()
  })

  it('offers the delay only where the sound can be held back', () => {
    const { delay } = setup({})
    const less = screen.getByRole<HTMLButtonElement>('button', { name: 'Audio delay: decrease' })
    expect(less.disabled).toBe(true)
    fireEvent.click(screen.getByRole('button', { name: 'Audio delay: increase' }))
    expect(delay.nudge).toHaveBeenCalledWith(50)
    cleanup()
    setup({}, { available: false })
    expect(screen.queryByRole('group', { name: 'Audio delay' })).toBeNull()
  })
})
