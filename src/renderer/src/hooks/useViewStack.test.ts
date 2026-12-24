// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { useViewStack, type View, type ViewStack } from './useViewStack'
import type { VodItem } from '@shared/types'

const HOME: View = {
  section: 'home',
  collection: null,
  detailRef: null,
  providerSeries: null,
  providerMovie: null,
  providerScope: null,
  filters: {
    kind: 'all',
    query: '',
    genreIds: [],
    keywordIds: [],
    person: null,
    yearFrom: null,
    yearTo: null,
    minRating: null,
    minVotes: 50,
    language: null,
    sort: 'popularity.desc',
    page: 1
  },
  person: null,
  settingsPage: null
}

const SERIES = { kind: 'series', id: 7, name: 'Dizi' } as VodItem

const stackOf = (): { current: ViewStack } => renderHook(() => useViewStack(HOME)).result

describe('useViewStack', () => {
  it('opens a page at its top and comes back to where the last one was left', () => {
    const stack = stackOf()
    act(() => stack.current.go({ collection: 'top-rated' }, 1840))
    expect(stack.current.view.collection).toBe('top-rated')
    expect(stack.current.visit.scroll).toBe(0)
    act(() => stack.current.go({ collection: null, person: { id: 1, name: 'Biri' } }, 320))
    act(() => stack.current.back())
    expect(stack.current.view.collection).toBe('top-rated')
    expect(stack.current.visit.scroll).toBe(320)
    act(() => stack.current.back())
    expect(stack.current.view).toEqual(HOME)
    expect(stack.current.visit.scroll).toBe(1840)
    expect(stack.current.canGoBack).toBe(false)
  })

  it('counts every step as a new showing, but not a change made in place', () => {
    const stack = stackOf()
    const start = stack.current.visit.id
    act(() => stack.current.replace({ filters: { ...HOME.filters, query: 'oda' } }))
    expect(stack.current.visit.id).toBe(start)
    expect(stack.current.view.filters.query).toBe('oda')
    act(() => stack.current.go({ section: 'sports' }))
    act(() => stack.current.back())
    expect(stack.current.visit.id).toBe(start + 2)
  })

  it('swaps a page for another without leaving it behind Back', () => {
    const stack = stackOf()
    act(() => stack.current.go({ detailRef: { kind: 'tv', id: 9 } }, 600))
    act(() => stack.current.swap({ detailRef: null, providerSeries: SERIES }))
    expect(stack.current.view.providerSeries).toBe(SERIES)
    expect(stack.current.visit.scroll).toBe(0)
    act(() => stack.current.back())
    expect(stack.current.view).toEqual(HOME)
    expect(stack.current.visit.scroll).toBe(600)
  })

  it('leads back from a page inside Settings to Settings, then to where it was opened from', () => {
    const stack = stackOf()
    act(() => stack.current.go({ section: 'settings' }, 900))
    act(() => stack.current.go({ settingsPage: 'about' }, 240))
    act(() => stack.current.go({ settingsPage: 'licenses' }))
    act(() => stack.current.back())
    expect(stack.current.view.settingsPage).toBe('about')
    act(() => stack.current.back())
    expect(stack.current.view).toEqual({ ...HOME, section: 'settings' })
    expect(stack.current.visit.scroll).toBe(240)
    act(() => stack.current.back())
    expect(stack.current.view).toEqual(HOME)
    expect(stack.current.visit.scroll).toBe(900)
  })

  it('stays put when there is nothing to go back to', () => {
    const stack = stackOf()
    const before = stack.current.visit
    act(() => stack.current.back())
    expect(stack.current.view).toBe(HOME)
    expect(stack.current.visit).toBe(before)
  })
})
