// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { LanguageProvider } from '@/i18n'
import type { PlayerEngine } from '@/hooks/usePlayerEngine'
import type { SubtitleDelay } from '@/hooks/useSubtitleDelay'
import type { SubtitleState } from '@/hooks/useSubtitles'
import { SUBTITLE_DEFAULTS } from '@/hooks/useSubtitleStyle'
import { PlayerSubtitleMenu } from './PlayerSubtitleMenu'

afterEach(cleanup)

const delayOf = (over: Partial<SubtitleDelay> = {}): SubtitleDelay => ({
  seconds: 0,
  isRemembered: false,
  canLess: true,
  canMore: true,
  nudge: vi.fn(),
  reset: vi.fn(),
  ...over
})

const subsOf = (over: Partial<SubtitleState> = {}): SubtitleState => ({
  active: null,
  cues: [],
  delay: delayOf(),
  busy: false,
  error: null,
  loadLocal: vi.fn(),
  clear: vi.fn(),
  ...over
})

const track = (order: number, language: string) => ({ order, language, title: null, codec: 'subrip', text: true, forced: false })

const engineOf = (over: Partial<PlayerEngine> = {}): PlayerEngine =>
  ({
    embedded: [track(0, 'tur'), track(1, 'eng')],
    embeddedTrack: null,
    setEmbeddedTrack: vi.fn(),
    subtitleTracks: [],
    subtitleTrack: -1,
    setSubtitleTrack: vi.fn(),
    ...over
  }) as unknown as PlayerEngine

function Harness({ engine = engineOf(), subs = subsOf(), streamDelay = delayOf() }): React.JSX.Element {
  const [isLookOpen, setIsLookOpen] = useState(false)
  return (
    <LanguageProvider lang="en">
      <PlayerSubtitleMenu
        engine={engine}
        subs={subs}
        streamDelay={streamDelay}
        look={{ style: SUBTITLE_DEFAULTS, set: vi.fn(), reset: vi.fn() }}
        isLookOpen={isLookOpen}
        onLookOpen={setIsLookOpen}
      />
    </LanguageProvider>
  )
}

const radio = (name: string): HTMLElement => screen.getByRole('radio', { name })
const button = (name: string): HTMLButtonElement => screen.getByRole('button', { name })

describe('PlayerSubtitleMenu', () => {
  it('chooses a language of the file and switches it off again', () => {
    const engine = engineOf()
    const { rerender } = render(<Harness engine={engine} />)
    expect(radio('Off').getAttribute('aria-checked')).toBe('true')
    fireEvent.click(radio('English'))
    expect(engine.setEmbeddedTrack).toHaveBeenCalledWith(1)

    const on = engineOf({ embeddedTrack: 1 })
    rerender(<Harness engine={on} />)
    expect(radio('English').getAttribute('aria-checked')).toBe('true')
    fireEvent.click(radio('English'))
    expect(on.setEmbeddedTrack).not.toHaveBeenCalled()
    fireEvent.click(radio('Off'))
    expect(on.setEmbeddedTrack).toHaveBeenCalledWith(null)
  })

  it('leaves the delay still until a subtitle is on, and says what to do', () => {
    render(<Harness streamDelay={delayOf({ seconds: 2 })} />)
    expect(button('Subtitle delay: increase').disabled).toBe(true)
    expect(button('Subtitle delay: +1').disabled).toBe(true)
    expect(screen.getByText('0 s')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Subtitle delay: Reset' })).toBeNull()
    expect(screen.getByText('Turn on a subtitle to set this.')).toBeTruthy()
  })

  it('moves the lines of the stream in small and large steps, and back', () => {
    const streamDelay = delayOf({ seconds: 0.25 })
    render(<Harness engine={engineOf({ embeddedTrack: 0 })} streamDelay={streamDelay} />)
    expect(screen.getByText('+0.25 s')).toBeTruthy()
    fireEvent.click(button('Subtitle delay: decrease'))
    fireEvent.click(button('Subtitle delay: increase'))
    fireEvent.click(button('Subtitle delay: −1'))
    fireEvent.click(button('Subtitle delay: +1'))
    expect(vi.mocked(streamDelay.nudge).mock.calls).toEqual([[-0.25], [0.25], [-1], [1]])

    fireEvent.click(button('Subtitle delay: Reset'))
    expect(streamDelay.reset).toHaveBeenCalled()
    /* The reset button goes once there is nothing to take back; the keyboard stays in the menu. */
    expect(document.activeElement).toBe(button('Subtitle delay: increase'))
  })

  it('stops where the lines can be moved no further', () => {
    render(<Harness engine={engineOf({ embeddedTrack: 0 })} streamDelay={delayOf({ seconds: 10, canMore: false })} />)
    expect(button('Subtitle delay: increase').disabled).toBe(true)
    expect(button('Subtitle delay: decrease').disabled).toBe(false)
  })

  it('moves a loaded file by its own delay, not the stream’s', () => {
    const subs = subsOf({ active: 'mine.srt', delay: delayOf({ seconds: -1.5, isRemembered: true }) })
    const streamDelay = delayOf({ seconds: 3 })
    render(<Harness engine={engineOf({ embeddedTrack: 0 })} subs={subs} streamDelay={streamDelay} />)
    expect(radio('mine.srt').getAttribute('aria-checked')).toBe('true')
    expect(radio('Turkish').getAttribute('aria-checked')).toBe('false')
    expect(screen.getByText('−1.5 s')).toBeTruthy()
    expect(screen.getByText('The delay you set for this title was remembered.')).toBeTruthy()
    fireEvent.click(button('Subtitle delay: increase'))
    expect(subs.delay.nudge).toHaveBeenCalledWith(0.25)
    expect(streamDelay.nudge).not.toHaveBeenCalled()
  })

  it('goes to the look and back to the row that led there', () => {
    render(<Harness />)
    fireEvent.click(button('Subtitle appearance'))
    expect(screen.queryByRole('radio', { name: 'Off' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: /^Back\b/ }))
    expect(document.activeElement).toBe(button('Subtitle appearance'))
  })
})
