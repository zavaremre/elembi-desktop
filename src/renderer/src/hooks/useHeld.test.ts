// @vitest-environment jsdom
import { renderHook } from '@testing-library/react'
import { expect, it } from 'vitest'
import { useHeld } from './useHeld'

it('stays at the value it had when the hold began, and catches up when it ends', () => {
  const { result, rerender } = renderHook(({ value, isHeld }) => useHeld(value, isHeld), { initialProps: { value: 'a', isHeld: false } })
  rerender({ value: 'b', isHeld: false })
  expect(result.current).toBe('b')
  rerender({ value: 'c', isHeld: true })
  expect(result.current).toBe('b')
  rerender({ value: 'd', isHeld: false })
  expect(result.current).toBe('d')
})
