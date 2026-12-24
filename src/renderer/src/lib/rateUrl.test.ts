import { describe, expect, it } from 'vitest'
import { rateUrl } from './rateUrl'

describe('rateUrl', () => {
  it('opens the review page of the store the copy came from', () => {
    expect(rateUrl({ store: 'mas', platform: 'darwin' })).toMatch(/^macappstore:\/\/.*action=write-review$/)
    expect(rateUrl({ store: 'msstore', platform: 'win32' })).toMatch(/^ms-windows-store:\/\/review\//)
  })

  it('opens the closest page there is for a direct download', () => {
    expect(rateUrl({ store: null, platform: 'darwin' })).toMatch(/^https:\/\/apps\.apple\.com\//)
    expect(rateUrl({ store: null, platform: 'win32' })).toMatch(/^https:\/\/apps\.microsoft\.com\//)
    expect(rateUrl({ store: null, platform: 'linux' })).toBe('https://github.com/zavaremre/elembi-desktop')
    expect(rateUrl(null)).toBe('https://github.com/zavaremre/elembi-desktop')
  })
})
