import { describe, expect, it } from 'vitest'
import { makeT } from '@shared/i18n'
import type { Progress } from '@shared/types'
import type { EpisodeTarget } from './episodes'
import { playerEpisode } from './playerEpisode'

const t = makeT('en')

const episode: EpisodeTarget = {
  url: 'http://panel.test/1.mkv',
  title: 'A series',
  sub: 'S1 E4 · The storm',
  name: 'The storm',
  image: null,
  episodeId: 1,
  episode: 4,
  length: '49 min'
}

const row = (position: number, duration: number): Progress => ({ key: 'series:1', position, duration }) as Progress

describe('playerEpisode', () => {
  it('names an unseen episode with its length', () => {
    expect(playerEpisode(episode, 3, undefined, t)).toEqual({ heading: '4. The storm', note: '49 min', share: 0, isWatched: false })
  })

  it('says how much is left of one that was started', () => {
    const view = playerEpisode(episode, 3, row(600, 1200), t)
    expect(view.share).toBe(0.5)
    expect(view.note).toContain('10')
    expect(view.isWatched).toBe(false)
  })

  it('says that an episode was seen', () => {
    const view = playerEpisode(episode, 3, row(1190, 1200), t)
    expect(view.isWatched).toBe(true)
    expect(view.note).toBe(t('player.watched'))
  })

  it('falls back to the number where the name is unknown', () => {
    expect(playerEpisode({ ...episode, name: null, episode: undefined }, 6, undefined, t).heading).toBe('Episode 7')
  })

  it('has no share for a row without a length', () => {
    expect(playerEpisode(episode, 3, row(600, 0), t).share).toBe(0)
  })
})
