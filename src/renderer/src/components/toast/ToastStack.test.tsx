// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useToast } from './ToastContext'
import { ToastProvider } from './ToastProvider'
import { ToastStack } from './ToastStack'

function Trigger({ onUndo }: { onUndo?: () => void }): React.JSX.Element {
  const toast = useToast()
  return (
    <button
      type="button"
      onClick={() => toast('Favorilere eklendi', { caption: 'Dune', action: onUndo ? { label: 'Geri al', onClick: onUndo } : undefined })}
    >
      show
    </button>
  )
}

const mount = (onUndo?: () => void): void => {
  render(
    <ToastProvider>
      <Trigger onUndo={onUndo} />
      <ToastStack />
    </ToastProvider>
  )
  fireEvent.click(screen.getByText('show'))
}

describe('ToastStack', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => {
    cleanup()
    vi.useRealTimers()
  })

  it('shows the toast in a polite live region and lets it go after five seconds', () => {
    mount()
    expect(screen.getByRole('status').textContent).toContain('Favorilere eklendi')
    act(() => vi.advanceTimersByTime(5000))
    expect(screen.queryByText('Favorilere eklendi')).toBeNull()
  })

  it('goes on Esc', () => {
    mount()
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(screen.queryByText('Favorilere eklendi')).toBeNull()
  })

  it('runs its button and then goes', () => {
    const undo = vi.fn()
    mount(undo)
    fireEvent.click(screen.getByText('Geri al'))
    expect(undo).toHaveBeenCalledOnce()
    expect(screen.queryByText('Favorilere eklendi')).toBeNull()
  })

  it('stays while the pointer is on it', () => {
    mount()
    fireEvent.mouseEnter(screen.getByText('Favorilere eklendi').closest('.fadeup') as Element)
    act(() => vi.advanceTimersByTime(8000))
    expect(screen.getByText('Favorilere eklendi')).toBeTruthy()
  })
})
