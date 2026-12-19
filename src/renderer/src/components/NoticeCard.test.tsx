// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { NoticeCard } from './NoticeCard'

afterEach(cleanup)

describe('NoticeCard stacked', () => {
  it('stacks icon, title, text and buttons in a centred column without an edge', () => {
    const retry = vi.fn()
    const { container } = render(
      <NoticeCard
        layout="stacked"
        title="Yayın açılamadı"
        message="Sağlayıcı yanıt vermedi (HTTP 602)"
        actions={[
          { label: 'Tekrar dene', onClick: retry },
          { label: 'Kapat', onClick: () => undefined }
        ]}
      />
    )
    const card = container.firstElementChild as HTMLElement
    expect(card.className).toContain('flex-col')
    expect(card.className).toContain('text-center')
    expect(card.className).not.toMatch(/(^|\s)border(\s|$)/)
    expect(screen.getByRole('heading', { name: 'Yayın açılamadı' })).toBeTruthy()
    const buttons = screen.getAllByRole('button').map((button) => button.textContent)
    expect(buttons).toEqual(['Tekrar dene', 'Kapat'])
    fireEvent.click(screen.getByRole('button', { name: 'Tekrar dene' }))
    expect(retry).toHaveBeenCalledOnce()
  })

  it('keeps the side-by-side row for toasts', () => {
    const { container } = render(<NoticeCard title="Güncelleme hazır" />)
    expect((container.firstElementChild as HTMLElement).className).toContain('border')
    expect(screen.queryByRole('heading')).toBeNull()
  })
})
