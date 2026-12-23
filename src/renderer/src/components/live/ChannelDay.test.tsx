// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { LanguageProvider } from '@/i18n'
import type { Channel, EpgEntry } from '@shared/types'
import { ChannelDay } from './ChannelDay'

const HOUR = 3_600_000
const NOW = new Date(2026, 5, 10, 14, 10).getTime()
const channel: Channel = { id: 4, num: 4, name: 'Deniz TV', logo: null, group: 'Ulusal', epgId: null, country: null, url: 'http://panel.test/4', archive: false }
/** An hour each, from 14:00 on. */
const day: EpgEntry[] = Array.from({ length: 24 }, (_, i) => {
  const start = new Date(2026, 5, 10, 14 + i).getTime()
  return { title: `Program ${i}`, description: '', start, stop: start + HOUR }
})

const toggle = vi.fn()
const show = (props: Partial<Parameters<typeof ChannelDay>[0]> = {}): void => {
  render(
    <LanguageProvider lang="tr">
      <ChannelDay channel={channel} entries={day} now={NOW} reminders={{ has: ({ start }) => start === day[2]?.start, toggle }} {...props} />
    </LanguageProvider>
  )
}

describe('ChannelDay', () => {
  afterEach(() => {
    cleanup()
    toggle.mockClear()
  })

  it('shows the next five, and the rest of today and tomorrow in place', () => {
    show()
    expect(screen.getByRole('heading').textContent).toBe('Bugün')
    expect(screen.getAllByRole('listitem').map((row) => row.querySelector('span')?.textContent)).toEqual([1, 2, 3, 4, 5].map((i) => `Program ${i}`))
    const more = screen.getByRole('button', { name: 'Tüm akış' })
    expect(more.getAttribute('aria-expanded')).toBe('false')
    fireEvent.click(more)
    expect(screen.getAllByRole('listitem')).toHaveLength(23)
    expect(screen.getAllByRole('heading').map((heading) => heading.textContent)).toEqual(['Bugün', 'Yarın'])
    fireEvent.click(screen.getByRole('button', { name: 'Daha az' }))
    expect(screen.getAllByRole('listitem')).toHaveLength(5)
  })

  it('sets a reminder for a programme, and tells which are set', () => {
    show()
    fireEvent.click(screen.getByRole('button', { name: 'Hatırlat, Program 1, 15:00' }))
    expect(toggle).toHaveBeenCalledWith(expect.objectContaining({ channelId: 4, start: day[1]?.start }))
    expect(screen.getByRole('button', { name: 'Kurulu, Program 2, 16:00' }).getAttribute('aria-pressed')).toBe('true')
  })

  it('has no bells on an adult channel, and is not there with nothing ahead', () => {
    show({ channel: { ...channel, adult: true } })
    expect(screen.queryByRole('button', { name: /Hatırlat/ })).toBeNull()
    cleanup()
    show({ entries: [] })
    expect(screen.queryByRole('heading')).toBeNull()
  })
})
