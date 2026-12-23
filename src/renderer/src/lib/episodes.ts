export interface EpisodeTarget {
  url: string
  title: string
  sub: string
  image: string | null
  /** The episode's own name, where anyone knows one. */
  name?: string | null
  /** A picture of the episode itself; `image` may be the series' cover. */
  still?: string | null
  /** "49 dk". */
  length?: string | null
  episodeId: number
  season?: number
  episode?: number
  imdbId?: string | null
  /** From an adult entry: the player waits for the over-18 answer, and its progress stays out of mixed rows. */
  adult?: boolean
}
