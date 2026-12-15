import { describe, expect, it, vi } from 'vitest'

/* Any request would go through the gate: a link refused before it is a link never reaches it. */
const gate = vi.fn(() => Promise.reject(new Error('fetched')))
vi.mock('./ratelimit', () => ({ withProvider: gate }))
vi.mock('./i18n', () => ({ t: (key: string) => key }))

const { resolveProviderLink } = await import('./resolve')

describe('a typed link', () => {
  it('is refused as no link when it is a word, without a request', async () => {
    for (const text of ['deneme', 'my provider link', 'http://deneme']) {
      expect(await resolveProviderLink(text)).toEqual({ credentials: null, error: 'resolve.notALink' })
    }
    expect(gate).not.toHaveBeenCalled()
  })

  it('takes the credentials straight from a complete link', async () => {
    expect(await resolveProviderLink('http://panel.example:8080/get.php?username=demo&password=demo')).toEqual({
      credentials: { host: 'http://panel.example:8080', user: 'demo', pass: 'demo', output: undefined },
      error: null
    })
  })
})
