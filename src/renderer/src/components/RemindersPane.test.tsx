// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { LanguageProvider } from '@/i18n'
import type { AnyReminder } from '@shared/types'
import { RemindersPane } from './RemindersPane'

const NOW = new Date(2026, 5, 10, 18, 0).getTime()
const HOUR = 3_600_000

const MATCH: AnyReminder = { channelId: 7, channelName: 'Kanal 7', title: 'Mavispor – Yeşilspor', start: NOW + 2 * HOUR, stop: NOW + 4 * HOUR, remindAt: NOW + 1.75 * HOUR }
const SERIES: AnyReminder = { kind: 'series', id: 7, title: 'Uzak Kıyı', image: null, at: NOW + 27 * HOUR }

const open = vi.fn()
const remove = vi.fn()
const show = (reminders: AnyReminder[], hasThem = true): void =>
  void render(
    <LanguageProvider lang="tr">
      <RemindersPane reminders={reminders} openerOf={(row) => (hasThem ? () => open(row) : null)} onRemove={remove} />
    </LanguageProvider>
  )

describe('RemindersPane', () => {
  beforeEach(() => {
    vi.useFakeTimers({ now: NOW })
  })
  afterEach(() => {
    cleanup()
    vi.clearAllMocks()
    vi.useRealTimers()
  })

  it('lists a match by its start and channel and a series by its hour, in the order given', () => {
    show([MATCH, SERIES])
    expect(screen.getAllByRole('listitem').map((row) => row.textContent)).toEqual([
      'Mavispor – YeşilsporBugün, 20:00 · Kanal 7',
      'Uzak KıyıYarın, 21:00 · Dizi'
    ])
  })

  it('opens what a reminder is about, and takes off the one whose cross is pressed', () => {
    show([MATCH, SERIES])
    fireEvent.click(screen.getByRole('button', { name: /Yarın, 21:00/ }))
    expect(open).toHaveBeenCalledWith(SERIES)
    fireEvent.click(screen.getByRole('button', { name: 'Mavispor – Yeşilspor hatırlatıcısını kaldır' }))
    expect(remove).toHaveBeenCalledWith(MATCH)
  })

  it('keeps a reminder removable once the provider no longer has what it is about', () => {
    show([SERIES], false)
    expect(screen.getAllByRole('button').map((button) => button.getAttribute('aria-label'))).toEqual(['Uzak Kıyı hatırlatıcısını kaldır'])
  })

  it('says how to set one when there is none', () => {
    show([])
    expect(screen.queryByRole('list')).toBeNull()
    expect(screen.getByText(/^Kurulu hatırlatıcı yok/)).toBeTruthy()
  })
})
