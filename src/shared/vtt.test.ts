import { describe, expect, it } from 'vitest'
import { retimeVtt } from './vtt'

const VTT = `WEBVTT

1
00:00:01.000 --> 00:00:02.500 line:90%
First

00:59:59.250 --> 01:00:01.000
Second`

describe('retimeVtt', () => {
  it('moves every line and keeps what stands beside its times', () => {
    const moved = retimeVtt(VTT, 1.25)
    expect(moved).toContain('00:00:02.250 --> 00:00:03.750 line:90%\nFirst')
    expect(moved).toContain('01:00:00.500 --> 01:00:02.250\nSecond')
  })

  it('drops a line that would end before the start, and cuts one that would begin there', () => {
    expect(retimeVtt(VTT, -3)).not.toContain('First')
    expect(retimeVtt(VTT, -2)).toContain('00:00:00.000 --> 00:00:00.500')
  })

  /* A thousand milliseconds has four digits, and the browser drops a line it cannot read the time of. */
  it('carries a rounded-up millisecond into the second', () => {
    expect(retimeVtt(VTT, 0.9996)).toContain('00:00:02.000 --> 00:00:03.500')
    expect(retimeVtt(VTT, -0.0004)).toContain('00:00:01.000 --> 00:00:02.500')
  })
})
