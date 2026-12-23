// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { LanguageProvider } from '@/i18n'
import type { VersionRow } from '@/lib/versions'
import { VersionList } from './VersionList'

afterEach(cleanup)

const show = (rows: VersionRow[], onPick = vi.fn()): HTMLElement[] => {
  render(
    <LanguageProvider lang="tr">
      <VersionList rows={rows} picked={rows[0].id} onPick={onPick} />
    </LanguageProvider>
  )
  return screen.getAllByRole('button')
}

const cells = (row: HTMLElement): (string | null)[] => [...row.querySelectorAll(':scope > span')].map((cell) => cell.textContent)

describe('"Sürüm"', () => {
  it('stands the picture and the sound in two columns when a copy says both', () => {
    const rows = show([
      { id: 1, quality: '4K', label: 'Türkçe dublaj' },
      { id: 2, quality: null, label: 'Türkçe altyazı' }
    ])
    expect(rows.map(cells)).toEqual([
      ['4K', 'Türkçe dublaj'],
      ['', 'Türkçe altyazı']
    ])
  })

  it('stands one word at the edge when no copy says both', () => {
    const rows = show([
      { id: 1, quality: null, label: 'Standart' },
      { id: 2, quality: '4K', label: '' }
    ])
    expect(rows.map(cells)).toEqual([['Standart'], ['4K']])
  })

  it('says which one Play opens, and hands over the one pressed', () => {
    const onPick = vi.fn()
    const rows = show([{ id: 1, quality: '4K', label: '' }, { id: 2, quality: '1080p', label: '' }], onPick)
    expect(rows.map((row) => row.getAttribute('aria-pressed'))).toEqual(['true', 'false'])
    fireEvent.click(rows[1])
    expect(onPick).toHaveBeenCalledWith(2)
  })
})
