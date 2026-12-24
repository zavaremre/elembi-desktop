/** Contract shared between the main and renderer processes. */

export type MediaKind = 'movie' | 'tv'

/**
 * What a failing line may really be about, said as a possibility. `credentials`: the panel cut the login check twice
 * in a row with no answer between, which is how some panels answer a username or password that has changed
 * (2026-12-19: an old password got resets, not a refusal, and the viewer read "unreachable" as a block).
 */
export type LineHint = 'credentials'

/**
 * Whether the panel may be asked anything. A refused password holds until the
 * viewer enters a new one; a block or an outage holds until `until`. A hint stays
 * past the pause until the panel answers or new details are saved.
 */
export type LineHealth =
  | { state: 'ok'; hint?: LineHint }
  /* The panel's own refusal: nothing left to suspect. */
  | { state: 'badCredentials'; hint?: never }
  | { state: 'blocked'; until: number; hint?: LineHint }
  | { state: 'unreachable'; until: number; hint?: LineHint }

/** A film or series TMDB found for a search, with every name it gave it, for finding it in the catalogue. */
export interface TitleHit {
  id: number
  kind: MediaKind
  year: number | null
  /** The interface language's title, the Turkish one and the original, without repeats. */
  titles: string[]
}

export interface TmdbItem {
  id: number
  kind: MediaKind
  title: string
  /** Also returned by the list endpoints; raises the provider hit rate a lot. */
  originalTitle?: string
  /**
   * The Turkish title when TMDB answered in another language: panels list "Interstellar" as "Yıldızlararası".
   * Used to find the title in the catalogue, never shown.
   */
  catalogueTitle?: string
  overview: string
  poster: string | null
  backdrop: string | null
  logo?: string | null
  year: string | null
  rating: number
  genres: string[]
  /** TMDB's genre ids in the title's own kind (a series' TV genres), for ranking related titles. */
  genreIds?: number[]
  /** "2002-05-01", or a series' first air date: orders a film series by release. */
  releaseDate?: string | null
  runtime?: number | null
  seasons?: number | null
}

export interface Genre {
  id: number
  name: string
  kind: MediaKind
}

/** Live channel from the Xtream panel. */
export interface Channel {
  id: number
  num: number
  name: string
  logo: string | null
  group: string
  /** The country its group is labelled with ("[TR] Spor" → "TR"): the group's name comes without the label. */
  groupCountry?: string
  epgId: string | null
  country: string | null
  url: string
  archive: boolean
  /** Adult content (shared/adultContent.ts): kept, but shown only after the viewer says they are over 18. */
  adult?: boolean
}

export interface EpgEntry {
  title: string
  description: string
  start: number
  stop: number
  /** What it is a game of, when a broadcaster's own listing says so (officialSchedule.ts); a panel's guide has none. */
  sport?: Sport
}

export interface NowNext {
  now: EpgEntry | null
  next: EpgEntry | null
  progress: number
}

/** A source the sports feed asks to be named with where its listings are shown. */
export type FeedCredit = { name: string; url: string }

/** Sport channels mark tape-delayed and highlight programmes; a fixture carries that state. */
export type FixtureTag = 'live' | 'scheduled' | 'replay' | 'highlights'

/** What a fixture is played at, read from its guide entry; the sports page is tabbed by it. */
export type Sport =
  | 'football'
  | 'basketball'
  | 'volleyball'
  | 'tennis'
  | 'handball'
  | 'motorsport'
  | 'americanFootball'
  | 'hockey'
  | 'baseball'
  | 'combat'
  | 'other'

/** 0: Turkish beIN SPORTS, 1: another Turkish (or untagged) channel, 2: another country's channel. */
export type BroadcastTier = 0 | 1 | 2

/** Fixture parsed out of an EPG programme title. */
export interface Match {
  channelId: number
  channelName: string
  channelLogo: string | null
  league: string
  /** The competition's country as an ISO 3166 code ("th" for Thailand's FA Cup), when the fixture feed gives one. */
  leagueCountry?: string | null
  home: string
  away: string
  start: number
  stop: number
  live: boolean
  /** Where the game is once its hour has come (feedClock in main/fixtureFeed.ts), else null. */
  clock: MatchClock
  tag: FixtureTag
  sport: Sport
  /** From the fixture feed while the game is on or over; the guide alone has none. */
  score?: { home: string; away: string } | null
  /** The feed's team logos, used ahead of the TheSportsDB badges. */
  homeLogo?: string | null
  awayLogo?: string | null
  /** Confirmed by the fixture feed: the game exists, and live means live. */
  verified?: boolean
  /** The guide's words on the programme, shown under the Sports hero as on the TV. */
  description?: string | null
  /** Other channels whose guide shows the same match, the sharpest first. */
  alternatives?: { channelId: number; channelName: string }[]
  /** Whose channel it plays on (main/broadcastOrder.ts); the replays are listed by it. */
  broadcast?: BroadcastTier
  /** A list of the games to be played names its channel for it (main/officialSchedule.ts): the game itself. */
  listed?: boolean
  /** For a replay: when the game itself kicked off, where the feed or an earlier showing tells (the Replays view). */
  airedAt?: number
}

/**
 * A match's clock as the fixture feed tells it: the football minute (with "+" in added time), half-time, a game
 * its feed still had not begun well after its hour ("awaited"), or null when nothing tells.
 */
export type MatchClock = { minute: number; added: boolean } | 'halftime' | 'awaited' | null

/** Xtream VOD movie or series entry. */
export interface VodItem {
  id: number
  kind: 'vod' | 'series'
  name: string
  cover: string | null
  rating: number | null
  group: string
  country: string | null
  audio: AudioVariant
  added: number
  url?: string
  containerExt?: string
  /** Adult content (shared/adultContent.ts): kept, but shown only after the viewer says they are over 18. */
  adult?: boolean
}

/** What a favourite has to carry to be drawn without asking anyone again. */
export type FavoriteKind = 'tmdb-movie' | 'tmdb-tv' | 'vod' | 'series' | 'live'

export interface Favorite {
  /** "<kind>:<id>" — a TMDB film and a provider film share id numbers. */
  key: string
  kind: FavoriteKind
  id: number
  title: string
  image: string | null
  added: number
  /**
   * What the provider's lists call the title (titleGroups.ts), on a row saved from a TMDB page whose entry TMDB's own
   * search does not know: without it the entry's card would not show the heart.
   */
  providerKey?: string
}

/** Rows to take out and to put in, by one click: a title can have been saved under several keys. */
export interface FavoritesChange {
  remove: string[]
  add: Favorite[]
}

export interface Progress {
  key: string
  kind: 'live' | 'vod' | 'series'
  id: number
  /** Stored so a resume never has to guess the container extension again. */
  url: string
  title: string
  sub?: string
  image?: string | null
  position: number
  duration: number
  updated: number
  /** Played from an adult entry: left out of Continue Watching until the viewer says they are over 18. */
  adult?: boolean
}

/** What a title marked watched by hand is remembered by when it was never played here. */
export type WatchedMark = Pick<Progress, 'key' | 'kind' | 'id' | 'title' | 'image' | 'duration' | 'adult'>

export type CastProtocol = 'chromecast' | 'dlna'

/** A TV on the local network that can be sent what is playing. */
export interface CastDevice {
  id: string
  name: string
  protocol: CastProtocol
  model: string | null
}

/** A search's result: the TVs found, or that the OS kept the app off the local network. */
export interface CastSearch {
  devices: CastDevice[]
  /** The viewer has to allow Local Network access in the system settings first. */
  denied: boolean
}

export type CastState = 'idle' | 'connecting' | 'buffering' | 'playing' | 'paused' | 'ended' | 'error'

export interface CastStatus {
  state: CastState
  /** The TV's name while a cast runs. */
  device: string | null
  /** Seconds into the title; for a channel, how long it has been on the TV. */
  position: number
  duration: number
  live: boolean
  error: string | null
}

/** What the player hands over when the viewer picks a TV. */
export interface CastRequest {
  deviceId: string
  /** The stream the player had open; the computer keeps reading it and serves it on. */
  src: string
  live: boolean
  title: string
  sub?: string
  image?: string | null
  start: number
  audioOrder: number
}

/** A live channel played lately: its id in the saved subscription's catalogue, and when. */
export interface RecentChannel {
  id: number
  at: number
}

/** A match or a programme the viewer asked to be reminded of (shared/reminders.ts). */
export interface Reminder {
  channelId: number
  channelName: string
  /** "Home – Away", or the programme's name. */
  title: string
  /** A match's competition. */
  caption?: string
  start: number
  stop: number
  /** When it goes off: a quarter of an hour before the start, or at the start when it was set later than that. */
  remindAt: number
  /** The viewer has seen the notice; the bell stays set until the programme is over. */
  dismissed?: boolean
}

/** A film or series the viewer asked to be reminded of, at the time they picked (shared/reminders.ts). */
export interface TitleReminder {
  /** The provider's entry the page was opened on, by the id it has there. */
  kind: 'vod' | 'series'
  id: number
  title: string
  image: string | null
  at: number
}

export type AnyReminder = Reminder | TitleReminder

/** Reminders taken out by key, and rows put in (one kept under the same key is replaced). */
export interface RemindersChange {
  remove: string[]
  add: AnyReminder[]
}

/** Something typed in search, and when: offered again while the field is empty (shared/searchHistory.ts). */
export interface SearchHistoryEntry {
  query: string
  at: number
}

/** Searches taken out by their words, and rows put in. */
export interface SearchHistoryChange {
  remove: string[]
  add: SearchHistoryEntry[]
}

/** Everything the app remembers as watched, newest first: what "Geçmişi temizle" removes. */
export interface WatchHistory {
  /** Half watched, or watched to the end; a title the viewer marked watched by hand is not among them. */
  titles: Progress[]
  channels: RecentChannel[]
}

export interface AppConfig {
  xtream: { host: string; user: string; pass: string; output: string }
  tmdb: { lang: string; region: string }
  /** 'tr' | 'en', already resolved against the system when unset. */
  language: string
  /** Whether the daily release check is allowed to run. */
  updateCheck: boolean
  favorites: Favorite[]
  /** The packaged version, so the about page cannot go stale. */
  version: string
  /** Where settings and caches live; differs on every platform. */
  dataDir: string
  platform: string
  /**
   * The store this copy came from, or null for a download from the site. A
   * store copy is updated by its store and runs under its rules.
   */
  store: 'mas' | 'msstore' | null
  /** The viewer said they are over 18 (decision 2026-12-19); kept until "Onayı kaldır" in Settings. */
  adultConfirmed: boolean
  /** Whether the app remembers what was watched and where it was left; the viewer's choice in Settings. */
  watchHistory: boolean
}

/** A release newer than the running build, and how far this copy is with it. */
export interface UpdateInfo {
  version: string
  /**
   * notify: this copy cannot install it (a .deb, the portable zip), so the
   * viewer is pointed at the release page. downloading and ready: it is being
   * fetched in the background, then waits for a restart.
   */
  state: 'notify' | 'downloading' | 'ready'
  /** 0–100 while downloading. */
  percent: number
  /** The release page, for the browser. */
  url: string
}

export interface ProviderStatus {
  ok: boolean
  message: string
  /** Set when the catalogue on screen came from disk rather than the panel. */
  offline?: boolean
  user?: {
    status: string
    expires: string | null
    /** The same date as a timestamp, so the interface can say how long is left. */
    expiresAt: number | null
    maxConnections: string
    activeConnections: string
  }
  counts?: { live: number; vod: number; series: number }
  /** When the lists on screen were downloaded, the oldest of them; null or absent when there are none. */
  listedAt?: number | null
  /** A check the panel cut before answering: the details may be wrong (the setup screen says so). */
  hint?: LineHint
}

/* ── TMDB detail ──────────────────────────────── */

export interface CastMember {
  id: number
  name: string
  character: string
  profile: string | null
}

/**
 * Someone worth noticing this week, with the trending titles they are in.
 *
 * Not from TMDB's own person trending list: that is driven by raw page views and
 * measured as unusable — twenty entries with popularity between 1 and 19, no
 * known-for credits at all, and names from the adult industry. The cast of the
 * week's trending titles is the same question answered with real data.
 */
export interface TrendingPerson {
  id: number
  name: string
  profile: string | null
  /** The trending titles they appear in, which is why they are listed. */
  titles: TmdbItem[]
}

/**
 * Someone's own page: their portraits, particulars and biography, and every
 * film and series they played in, most popular first. The page keeps the ones
 * the provider carries.
 */
export interface PersonDetail {
  id: number
  name: string
  /** TMDB image paths, the main portrait first. */
  photos: string[]
  biography: string | null
  /** As TMDB writes them, "1959-06-05"; null when unknown. */
  birthday: string | null
  deathday: string | null
  placeOfBirth: string | null
  films: TmdbItem[]
  series: TmdbItem[]
}

export interface CrewMember {
  id: number
  name: string
  job: string
}

/** Who made a film, with a photo: the page has a card for them where there are too few pictures for a gallery. */
export interface TitleMaker extends CrewMember {
  profile: string | null
}

/** A picture of a title's gallery: a still of it (16:9) or a poster (2:3), as TMDB's file path. */
export interface TitlePicture {
  path: string
  kind: 'scene' | 'poster'
}

export interface Keyword {
  id: number
  name: string
}

/** A company, a TV network or a person TMDB names with its id. */
export interface NamedRef {
  id: number
  name: string
}

/**
 * What a studio, universe or network row is read from (renderer lib/related/franchise.ts picks it): TMDB's
 * discover by a universe keyword, by a studio's companies or by a channel's networks, best known first.
 */
export type FranchiseQuery =
  | { by: 'keyword'; id: number }
  | { by: 'companies'; ids: number[] }
  | { by: 'networks'; ids: number[] }

export interface SeasonSummary {
  number: number
  name: string
  episodes: number
  air: string | null
  poster: string | null
  overview: string
}

/** Everything the detail page shows, in one request via append_to_response. */
export interface TmdbDetail extends TmdbItem {
  tagline: string
  status: string
  originalTitle: string
  originalLanguage: string
  /** Original plus localised titles; used to match the provider catalogue. */
  alternativeTitles: string[]
  keywords: Keyword[]
  cast: CastMember[]
  /** Everyone TMDB lists, for the details sheet (up to 60). */
  fullCast: CastMember[]
  directors: TitleMaker[]
  /** Who made it, by job (director, screenplay, writer, novel, story, producer, music, photography). */
  crew: CrewMember[]
  /** "2014-11-05", a series' first air date. */
  releaseDate: string | null
  /** A series' last air date, for "2008 – 2013"; null for a film. */
  lastAirDate: string | null
  /** Episodes of the whole series; null for a film or when TMDB does not say. */
  episodeCount: number | null
  /** A film's cost and takings in US dollars; null when TMDB does not know them (it says 0). */
  budget: number | null
  revenue: number | null
  /** Spoken languages, named in the interface's language. */
  languages: string[]
  studios: string[]
  trailerKey: string | null
  /** Another picture of the title without words on it, for the trailer beside its backdrop; null when TMDB has one only. */
  secondBackdrop: string | null
  /** Its scenes, then its posters, the page's own first in each; up to 30 of a kind. */
  gallery: TitlePicture[]
  certification: string | null
  countries: string[]
  networks: string[]
  voteCount: number
  episodeRuntime: number | null
  seasonsList: SeasonSummary[]
  similar: TmdbItem[]
  recommendations: TmdbItem[]
  imdbId: string | null
  watch: WatchOptions
  /** The series a film belongs to, when TMDB groups it into one. */
  collection: { id: number; name: string } | null
  /** Every genre id of the title (genreIds above holds them all here), for ranking related titles. */
  genreIds: number[]
  /** Every keyword id (keywords holds the first 18 for display): a universe keyword may come later. */
  keywordIds: number[]
  /** A film's production companies with their ids, for its studio row. */
  companies: NamedRef[]
  /** A series' channels or platforms with their ids, for its network row. */
  tvNetworks: NamedRef[]
  /** Who created a series (TMDB's created_by), for "Yaratıcının diğer dizileri". */
  creators: NamedRef[]
}

/** 'dub' = Turkish audio, 'sub' = original audio with subtitles. */
export type AudioVariant = 'dub' | 'sub' | null

export interface WatchProvider {
  id: number
  name: string
  logo: string | null
}

/** Legal streaming options for the configured region, from TMDB/JustWatch. */
export interface WatchOptions {
  link: string | null
  flatrate: WatchProvider[]
  rent: WatchProvider[]
  buy: WatchProvider[]
  free: WatchProvider[]
}

/** A person a search text matched, offered as a way into their work. */
export interface PersonHit {
  id: number
  name: string
  profile: string | null
  /** Titles they are known for: two actors share a name often enough to matter. */
  known: string
}

export interface SearchResult {
  titles: TmdbItem[]
  keywords: Keyword[]
  people: PersonHit[]
}

/* ── discover / filtering ─────────────────────── */

export type SortOption =
  | 'popularity.desc'
  | 'vote_average.desc'
  | 'primary_release_date.desc'
  | 'revenue.desc'
  | 'title.asc'

/** The discover page's switch: one kind, or films and series together. */
export type DiscoverKind = MediaKind | 'all'

export interface DiscoverFilters {
  kind: DiscoverKind
  /** Free text. TMDB search ignores filters, so those are applied locally. */
  query: string
  genreIds: number[]
  keywordIds: number[]
  /**
   * A cast member whose work is being browsed. The name travels with the id so
   * the chip can say who it is — unlike keywords, which show as a bare "#1234".
   */
  person: { id: number; name: string } | null
  yearFrom: number | null
  yearTo: number | null
  minRating: number | null
  minVotes: number | null
  language: string | null
  sort: SortOption
  page: number
  /**
   * The search page's "Oyuncu" chip: people rather than titles. Kept with the page's view so Back returns to
   * it; never sent to TMDB's discover.
   */
  people?: boolean
}

export interface DiscoverResult {
  items: TmdbItem[]
  page: number
  totalPages: number
  totalResults: number
  /** True when filters had to be applied locally because a text query was used. */
  filteredLocally: boolean
}

/* ── seasons and episodes ─────────────────────── */

export interface Episode {
  number: number
  name: string
  overview: string
  still: string | null
  air: string | null
  runtime: number | null
  rating: number
}

export interface SeasonDetail {
  number: number
  name: string
  overview: string
  poster: string | null
  air: string | null
  episodes: Episode[]
}

/* ── subtitles ────────────────────────────────── */

/** Remembered subtitle offset for one title, in seconds. */
export interface SubtitleSync {
  delay: number
}

export interface SubtitleFile {
  label: string
  /** WebVTT text, ready to be turned into a blob track. */
  vtt: string
}

/* ── local remux ──────────────────────────────── */

export interface AudioTrackInfo {
  /** Position among audio streams, which is what ffmpeg's -map expects. */
  order: number
  language: string | null
  title: string | null
  codec: string
  channels: number
  /** False for AC-3, E-AC-3, DTS and friends, which Chromium cannot decode. */
  playable: boolean
}

/**
 * A subtitle track carried inside the file. These are worth far more than
 * anything downloaded: they ship with the video, so their timing cannot drift.
 */
export interface SubtitleTrackInfo {
  /** Position among subtitle streams, which is what ffmpeg's -map 0:s:N wants. */
  order: number
  language: string | null
  title: string | null
  codec: string
  /** False for bitmap formats like PGS, which cannot become text without OCR. */
  text: boolean
}

export interface MediaProbe {
  duration: number
  /** The first picture stream: a TV that cannot decode it gets it re-encoded. */
  video: { codec: string; pixFmt: string | null } | null
  audio: AudioTrackInfo[]
  subtitles: SubtitleTrackInfo[]
  needsRemux: boolean
}


/** One artwork lookup for a provider entry. */
export interface ArtworkRequest {
  /** Stable cache key, e.g. "series-8". */
  key: string
  name: string
  kind: 'vod' | 'series'
  year?: number | null
}

/** What is known about one title of the catalogue, for the Films and Series pages. */
export interface CatalogueFact {
  /** TMDB's number for the title; null while it is not looked up, and when TMDB does not know it. */
  tmdbId: number | null
  /** TMDB's genre ids, the TV list's for a series; empty when TMDB does not know the title. Null while it is not looked up. */
  genres: number[] | null
  /** TMDB's year, else the one the provider's name carries. */
  year: number | null
  /** Dollars; 0 when there is no figure, null while it was not asked. */
  budget: number | null
  /** The language it was made in, as TMDB writes it ("tr"); empty when TMDB does not say. Null while it is not looked up. */
  originalLanguage: string | null
}

/** `off` without a TMDB key; `paused` while a failed lookup rests before the next try. */
export type CatalogueFactsState = 'off' | 'active' | 'paused'

export interface CatalogueFactsUpdate {
  /** The whole catalogue rather than what changed since the last update. */
  isFull: boolean
  /** By catalogueKey. */
  facts: Record<string, CatalogueFact>
  state: CatalogueFactsState
}

/** What TMDB says about a provider entry it matched with confidence. */
export interface TitleFacts {
  poster: string | null
  /** TMDB movie genre ids; a series' TV genres are mapped onto them. */
  genres: number[]
}
