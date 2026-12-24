import { describe, expect, it, vi } from 'vitest'
import { isMomentary, streamFailure, streamFailureText, technicalDetail, type StreamFailure } from './streamFailure'

vi.mock('./i18n', () => ({
  t: (key: string, values?: Record<string, string>) => (values ? `${key}(${Object.values(values).join()})` : key)
}))

const SRC = 'http://panel.example:8080/movie/viewer/hunter2/1.mkv'

/* What ffmpeg 8.1 writes for each answer, measured against a local server. */
const refused = (status: string, summary: string): string =>
  `[http @ 0x7f8] HTTP error ${status}\n[in#0 @ 0x7f9] Error opening input: ${summary}\nError opening input file ${SRC}.\nError opening input files: ${summary}\n`

describe('the reason a stream did not open', () => {
  it.each<[string, StreamFailure, string]>([
    ['a server error', 'server', refused('503 Service Unavailable', 'Server returned 5XX Server Error reply')],
    ['a server error without its number', 'server', 'Error opening input files: Server returned 5XX Server Error reply'],
    ['too many requests', 'rateLimited', refused('429 Too Many Requests', 'Server returned 429 Too Many Requests')],
    ['a wrong login', 'refused', refused('401 Unauthorized', 'Server returned 401 Unauthorized (authorization failed)')],
    ['a closed account', 'refused', refused('403 Forbidden', 'Server returned 403 Forbidden (access denied)')],
    ['another refusal', 'refused', refused('456 ', 'Server returned 4XX Client Error, but not one of 40{0,1,3,4}')],
    ['a missing file', 'missing', refused('404 Not Found', 'Server returned 404 Not Found')],
    ['a page in place of the video', 'unreadable', 'Error opening input files: Invalid data found when processing input'],
    ['a server that hangs up', 'network', '[tcp @ 0x7f8] Connection to tcp://panel.example:8080 failed: Connection refused'],
    ['no network', 'network', 'Failed to resolve hostname panel.example: nodename nor servname provided'],
    ['no network on Windows', 'network', 'Error opening input files: Error number -10054 occurred'],
    ['something else', 'unknown', 'Conversion failed!'],
    ['nothing said', 'unknown', '']
  ])('reads %s', (_, failure, output) => {
    expect(streamFailure(output)).toBe(failure)
  })

  it('asks again only for what may be over in a moment', () => {
    const all: StreamFailure[] = ['server', 'rateLimited', 'refused', 'missing', 'network', 'unreadable', 'timeout', 'notRun', 'unknown']
    expect(all.filter(isMomentary)).toEqual(['server', 'network', 'unreadable'])
  })

  it('has words of its own for each', () => {
    expect(streamFailureText('server')).toBe('err.streamBusy')
    expect(streamFailureText('unreadable')).toBe('err.streamBusy')
    expect(streamFailureText('rateLimited')).toBe('err.http.rateLimited')
    expect(streamFailureText('refused')).toBe('err.http.providerRefused')
    expect(streamFailureText('network')).toBe('err.net.noConnection(err.where.provider)')
    expect(streamFailureText('timeout')).toBe('err.net.timeout(err.where.provider)')
    expect(streamFailureText('notRun')).toBe('err.localStart')
    expect(streamFailureText('missing')).toBe('err.streamFailed')
    expect(streamFailureText('unknown')).toBe('err.streamFailed')
  })
})

describe('the detail for the log', () => {
  it('keeps the number and leaves out the address with the login in it', () => {
    const detail = technicalDetail(refused('503 Service Unavailable', 'Server returned 5XX Server Error reply'), SRC)
    expect(detail).toContain('HTTP error 503 Service Unavailable')
    expect(detail).toContain('<address>')
    expect(detail).not.toMatch(/viewer|hunter2|panel\.example/)
  })

  it('leaves out the host where it stands alone', () => {
    expect(technicalDetail('Failed to resolve hostname panel.example: not known', SRC)).toBe(
      'Failed to resolve hostname <host>: not known'
    )
  })

  it('keeps the last lines of a long output', () => {
    const output = Array.from({ length: 9 }, (_, i) => `line ${i}`).join('\n')
    expect(technicalDetail(output, SRC)).toBe('line 5 | line 6 | line 7 | line 8')
  })

  it('takes an address it cannot read', () => {
    expect(technicalDetail('no such file', 'not an address')).toBe('no such file')
  })
})
