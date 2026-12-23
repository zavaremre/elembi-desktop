import { describe, expect, it } from 'vitest'
import { makeT } from '@shared/i18n'
import type { AudioTrackInfo } from '@shared/types'
import { audioTrackLabel } from './audioTrack'

const t = makeT('en')
const track = (patch: Partial<AudioTrackInfo> = {}): AudioTrackInfo => ({
  order: 0,
  language: 'tur',
  title: null,
  codec: 'aac',
  channels: 2,
  playable: true,
  ...patch
})

describe('audioTrackLabel', () => {
  it('names the language and the speakers, not the codec', () => {
    expect(audioTrackLabel(track(), 0, t)).toBe('Turkish · Stereo')
    expect(audioTrackLabel(track({ language: 'eng', codec: 'eac3', channels: 6 }), 1, t)).toBe('English · 5.1')
  })

  it('keeps the name the file gives a track', () => {
    expect(audioTrackLabel(track({ title: 'Commentary' }), 0, t)).toBe('Turkish · Commentary · Stereo')
  })

  it('counts a track without a language and leaves out an unusual number of channels', () => {
    expect(audioTrackLabel(track({ language: null, channels: 0 }), 1, t)).toBe(t('track.audio', { n: 2 }))
  })
})
