import { describe, expect, it } from 'vitest'
import { cueLines, cuesAt, signedSeconds } from './subtitleTiming'

const cue = (startTime: number, endTime: number, text: string): TextTrackCue => ({ startTime, endTime, text }) as unknown as TextTrackCue
const CUES = [cue(1, 6, 'one'), cue(5, 8, 'two'), cue(8, 9, 'three')]

describe('cuesAt', () => {
  it('gives every line said at that moment', () => {
    expect(cueLines(cuesAt(CUES, 5.5))).toEqual(['one', 'two'])
  })

  it('takes a line from its start up to its end', () => {
    expect(cueLines(cuesAt(CUES, 1))).toEqual(['one'])
    expect(cueLines(cuesAt(CUES, 8))).toEqual(['three'])
    expect(cuesAt(CUES, 9)).toEqual([])
  })

  it('has nothing for a track that is switched off', () => {
    expect(cuesAt(null, 5)).toEqual([])
  })
})

describe('cueLines', () => {
  it('leaves out cues without words', () => {
    expect(cueLines([cue(0, 1, ''), { startTime: 0, endTime: 1 } as TextTrackCue, cue(0, 1, 'said')])).toEqual(['said'])
  })
})

describe('signedSeconds', () => {
  it('says which way, in the language’s own decimals', () => {
    expect(signedSeconds(0.25, 'tr-TR')).toBe('+0,25')
    expect(signedSeconds(-1.5, 'en-GB')).toBe('−1.5')
    expect(signedSeconds(1, 'tr-TR')).toBe('+1')
  })

  it('gives no sign to none', () => {
    expect(signedSeconds(0, 'tr-TR')).toBe('0')
    expect(signedSeconds(-0, 'en-GB')).toBe('0')
  })
})
