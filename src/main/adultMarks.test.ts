import { describe, expect, it } from 'vitest'
import { withAdultMarks } from './adultMarks'

type Row = { name: string; group: string; adult?: boolean }
const rows = (...items: Row[]): Row[] => items

describe('withAdultMarks', () => {
  it('marks a saved catalogue without the flag by category and channel names', () => {
    const marked = withAdultMarks(
      rows(
        { name: 'TRT 1', group: 'Ulusal' },
        { name: 'Kanal A', group: 'XXX | +18' },
        { name: 'Playboy TV', group: 'Ulusal' },
        { name: 'Cartoon', group: 'Adult Swim' }
      ),
      true
    )
    expect(marked.map((item) => item.adult)).toEqual([false, true, true, false])
  })

  it('reads channel brands only for channels', () => {
    expect(withAdultMarks(rows({ name: 'Playboy TV', group: 'Belgesel' }), false)[0].adult).toBe(false)
  })

  it('keeps what the panel parse decided and returns the same list when nothing is missing', () => {
    const fresh = rows({ name: 'Film A', group: 'Aksiyon', adult: true }, { name: 'Film B', group: 'Erotik', adult: false })
    expect(withAdultMarks(fresh, false)).toBe(fresh)
    const mixed = withAdultMarks([...fresh, { name: 'Film C', group: 'Erotik' }], false)
    expect(mixed.map((item) => item.adult)).toEqual([true, false, true])
  })
})
