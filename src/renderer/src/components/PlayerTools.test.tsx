// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { LanguageProvider } from '@/i18n'
import { PlayerMenu } from './PlayerMenu'
import { PlayerTools, type PlayerMenuName } from './PlayerTools'

afterEach(cleanup)

function Harness(): React.JSX.Element {
  const [open, setOpen] = useState<PlayerMenuName | null>(null)
  return (
    <LanguageProvider lang="en">
      <PlayerTools
        open={open}
        onToggle={(name) => setOpen((current) => (current === name ? null : name))}
        menus={{
          audio: (
            <PlayerMenu label="Audio menu">
              <button type="button" onClick={() => setOpen(null)}>
                Pick
              </button>
            </PlayerMenu>
          ),
          subtitles: <PlayerMenu label="Subtitle menu">Off</PlayerMenu>,
          episodes: null,
          settings: <PlayerMenu label="Settings menu">Quality</PlayerMenu>,
          cast: <PlayerMenu label="Cast menu">TVs</PlayerMenu>
        }}
        speed={1.5}
        isFullscreen={false}
        onPip={vi.fn()}
        onFullscreen={vi.fn()}
      />
    </LanguageProvider>
  )
}

describe('PlayerTools', () => {
  it('leaves out the buttons a title has no use for', () => {
    render(<Harness />)
    expect(screen.queryByRole('button', { name: 'Episodes' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Next episode' })).toBeNull()
    expect(screen.getByText('1.5×')).toBeTruthy()
  })

  it('opens one menu at a time and says which', () => {
    render(<Harness />)
    const settings = screen.getByRole('button', { name: 'Settings' })
    fireEvent.click(settings)
    expect(settings.getAttribute('aria-expanded')).toBe('true')
    expect(screen.getByRole('group', { name: 'Settings menu' })).toBeTruthy()
    fireEvent.click(settings)
    expect(screen.queryByRole('group', { name: 'Settings menu' })).toBeNull()
  })

  it('hands the focus back to the button when a menu opened from the keyboard closes', () => {
    render(<Harness />)
    const audio = screen.getByRole('button', { name: 'Audio language' })
    audio.focus()
    fireEvent.click(audio)
    const pick = screen.getByRole('button', { name: 'Pick' })
    pick.focus()
    fireEvent.click(pick)
    expect(document.activeElement).toBe(audio)
  })

  it('leaves the focus off the button for a mouse, so Space still pauses', () => {
    render(<Harness />)
    const audio = screen.getByRole('button', { name: 'Audio language' })
    // False: the press was prevented, which is what keeps a browser from focusing the button.
    expect(fireEvent.mouseDown(audio)).toBe(false)
    fireEvent.click(audio)
    const pick = screen.getByRole('button', { name: 'Pick' })
    pick.focus()
    fireEvent.click(pick)
    expect(document.activeElement).not.toBe(audio)
  })
})
