// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { LanguageProvider } from '@/i18n'
import type { Progress, VodItem } from '@shared/types'
import { useFilmCopy, type FilmCopy } from './useFilmCopy'

const film = (id: number): VodItem => ({ id, kind: 'vod', name: `Örnek ${id}`, cover: null, rating: null, group: 'Paket', country: null, audio: null, added: 0 })
const COPIES = [film(1), film(2)]
const at = (id: number, position: number): Progress => ({ key: `vod:${id}`, kind: 'vod', id, url: '', title: '', position, duration: 6000, updated: 1 })

const open = (progress: Progress[]): { current: FilmCopy } =>
  renderHook(() => useFilmCopy(COPIES, COPIES[0], progress), {
    wrapper: ({ children }) => <LanguageProvider lang="tr">{children}</LanguageProvider>
  }).result

describe('the copy a film plays', () => {
  it('is the page’s own one with nothing watched', () => {
    expect(open([]).current).toMatchObject({ chosen: COPIES[0], share: null, timeLeft: null })
  })

  it('is the one left half way, with what is left of it', () => {
    const { chosen, share, timeLeft } = open([at(2, 3000)]).current
    expect(chosen).toBe(COPIES[1])
    expect(share).toBe(0.5)
    expect(timeLeft).toContain('50')
  })

  it('is the picked one from then on, and starts from its own beginning', () => {
    const copy = open([at(2, 3000)])
    act(() => copy.current.pick(1))
    expect(copy.current).toMatchObject({ chosen: COPIES[0], share: null, timeLeft: null })
  })
})
