import { useEffect, useMemo, useRef, useState } from 'react'
import { useT } from '@/i18n'
import { ChannelCard } from '@/components/ChannelCard'
import { PersonCard } from '@/components/PersonCard'
import { PosterCard } from '@/components/PosterCard'
import { RecentSearches } from '@/components/RecentSearches'
import { Row } from '@/components/Row'
import { useProviderPosters } from '@/hooks/useProviderPosters'
import { useRecentGuide } from '@/hooks/useRecentGuide'
import type { RecentSearches as RecentSearchControls } from '@/hooks/useRecentSearches'
import { useTitleGroups } from '@/hooks/useTitleGroups'
import { useTitleMeta } from '@/hooks/useTitleMeta'
import { useTmdbAtProvider } from '@/hooks/useTmdbAtProvider'
import { searchableNames, searchCatalogue } from '@/lib/catalogueSearch'
import { isRealChannel } from '@/lib/channels'
import { norm } from '@/lib/match'
import { poster } from '@/lib/img'
import { onePerTitle } from '@/lib/titleGroups'
import type { ProviderIndex } from '@/lib/providerIndex'
import type { Channel, Genre, PersonHit, TmdbItem, TrendingPerson, VodItem } from '@shared/types'

/** The search waits this long after the last key (SearchScreen.kt DEBOUNCE_MS). */
const DEBOUNCE_MS = 350
/** This week's chart, films and series in turn. */
const CHART_SIZE = 10
/** Each row of results holds at most this many cards. */
const RESULT_LIMIT = 40
/** TMDB's "TV Movie" is a format rather than a genre a viewer browses by. */
const TV_MOVIE = 10770
/** The genre tiles' tints (RowView.kt GENRE_TONES), each fading into the card colour. */
const GENRE_TONES = ['#3a1d1a', '#16263a', '#3a3016', '#2a1a33', '#163327', '#1a2f3a']

interface FindPageProps {
  channels: Channel[]
  vod: VodItem[]
  series: VodItem[]
  trending: TmdbItem[]
  genres: Genre[]
  people: TrendingPerson[]
  providerIndex: ProviderIndex | null
  /** The last searches, over the chart while nothing is typed. */
  recentSearches: RecentSearchControls
  onPlayChannel: (channel: Channel) => void
  onOpenVod: (item: VodItem) => void
  onOpenTmdb: (item: TmdbItem) => void
  onOpenGenre: (genre: Genre) => void
  onOpenPerson: (person: { id: number; name: string }) => void
  /** The desktop's Discover, with every filter, for what was typed. */
  onSeeAll: (query: string) => void
  /** Esc: back to where search was opened from. */
  onClose: () => void
}

/**
 * Search as the TV's page (apps/tv-android search/SearchScreen.kt, board P05-Ara): the big field, then
 * before anything is typed the last searches, this week's chart as ranked posters, the genres as tiles and the people of the
 * week; once typed, the matches as rows: people, channels, the provider's films and its series.
 */
export function FindPage({
  channels,
  vod,
  series,
  trending,
  genres,
  people,
  providerIndex,
  recentSearches,
  onPlayChannel,
  onOpenVod,
  onOpenTmdb,
  onOpenGenre,
  onOpenPerson,
  onSeeAll,
  onClose
}: FindPageProps): React.JSX.Element {
  const t = useT()
  const metaOf = useTitleMeta(genres)
  const groups = useTitleGroups()
  const [text, setText] = useState('')
  const [query, setQuery] = useState('')
  const [peopleHits, setPeopleHits] = useState<PersonHit[]>([])
  const input = useRef<HTMLInputElement>(null)

  useEffect(() => input.current?.focus(), [])
  /* Esc leaves search wherever focus is on the page; a dialog open above it (the palette) closes first. */
  useEffect(() => {
    const handleKey = (event: KeyboardEvent): void => {
      if (event.key !== 'Escape' || event.defaultPrevented) return
      if (document.querySelector('[role="dialog"]')) return
      event.preventDefault()
      onClose()
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [onClose])
  useEffect(() => {
    const timer = window.setTimeout(() => setQuery(text.trim()), DEBOUNCE_MS)
    return () => window.clearTimeout(timer)
  }, [text])
  useEffect(() => {
    if (query.length < 3) {
      setPeopleHits([])
      return
    }
    let alive = true
    window.elembi.tmdb
      .searchPeople(query)
      .then((hits) => alive && setPeopleHits(hits ?? []))
      .catch(() => alive && setPeopleHits([]))
    return () => {
      alive = false
    }
  }, [query])

  const filmNames = useMemo(() => searchableNames(vod), [vod])
  const seriesNames = useMemo(() => searchableNames(series), [series])
  const films = useMemo(() => (query ? onePerTitle(searchCatalogue(filmNames, query), groups) : []), [filmNames, query, groups])
  const shows = useMemo(() => (query ? onePerTitle(searchCatalogue(seriesNames, query), groups) : []), [seriesNames, query, groups])
  const listed = useMemo(() => new Set([...films, ...shows].map(groups.keyOf)), [films, shows, groups])
  /* The names TMDB knows for the provider's titles ("room" for the film the panel lists as "Oda"). */
  const viaTmdb = useTmdbAtProvider(query, providerIndex, listed)
  const filmHits = [...films, ...viaTmdb.items.filter((item) => item.kind === 'vod')].slice(0, RESULT_LIMIT)
  const seriesHits = [...shows, ...viaTmdb.items.filter((item) => item.kind === 'series')].slice(0, RESULT_LIMIT)
  const channelHits = useMemo(() => {
    const folded = norm(query)
    return folded ? channels.filter((channel) => isRealChannel(channel.name) && norm(channel.name).includes(folded)).slice(0, RESULT_LIMIT) : []
  }, [channels, query])
  const guide = useRecentGuide(channelHits.map((channel) => channel.id))
  const posters = useProviderPosters([...filmHits, ...seriesHits])
  const found = filmHits.length + seriesHits.length + channelHits.length

  const chart = useMemo(() => {
    const filmsTrending = trending.filter((item) => item.kind === 'movie')
    const seriesTrending = trending.filter((item) => item.kind === 'tv')
    const mixed: TmdbItem[] = []
    for (let i = 0; mixed.length < CHART_SIZE && (i < filmsTrending.length || i < seriesTrending.length); i++) {
      if (filmsTrending[i]) mixed.push(filmsTrending[i])
      if (seriesTrending[i] && mixed.length < CHART_SIZE) mixed.push(seriesTrending[i])
    }
    return mixed
  }, [trending])
  const genreTiles = genres.filter((genre) => genre.kind === 'movie' && genre.id !== TV_MOVIE)

  /* The pill or the ✕ pressed is gone after it, so the focus goes to the field. */
  const pickSearch = (search: string): void => {
    setText(search)
    setQuery(search)
    input.current?.focus()
  }
  const removeSearch = (search: string): void => {
    recentSearches.remove(search)
    input.current?.focus()
  }
  const clearSearches = (): void => {
    recentSearches.clear()
    input.current?.focus()
  }
  /* A search is worth remembering once it led somewhere. */
  const openPerson = (person: PersonHit): void => {
    recentSearches.remember(query)
    onOpenPerson({ id: person.id, name: person.name })
  }

  const playChannel = (channel: Channel): void => {
    recentSearches.remember(query)
    onPlayChannel(channel)
  }

  const posterCard = (item: VodItem): React.JSX.Element => {
    const key = `${item.kind}-${item.id}`
    return (
      <PosterCard
        key={key}
        title={item.name}
        image={poster(posters.paths.get(key)) ?? (posters.resolved.has(key) ? item.cover : null)}
        kind={item.kind}
        pending={!posters.resolved.has(key)}
        rating={item.rating}
        meta={metaOf(item)}
        onOpen={() => {
          recentSearches.remember(query)
          onOpenVod(item)
        }}
      />
    )
  }

  return (
    <main className="shell pb-[calc(var(--u)*96)]">
      <div className="flex flex-col gap-[calc(var(--u)*16)] px-[var(--pad)] pt-[calc(var(--u)*36)] pb-[calc(var(--u)*32)]">
        {/* The TV's field (search/SearchField.kt): an 80 px pill, the white ring while typing, Search inside. */}
        <form
          role="search"
          onSubmit={(event) => {
            event.preventDefault()
            if (!text.trim()) return
            recentSearches.remember(text)
            onSeeAll(text.trim())
          }}
          className="flex h-[max(56px,calc(var(--u)*80))] items-center gap-[calc(var(--u)*14)] rounded-full bg-surf pr-[calc(var(--u)*8)] pl-[calc(var(--u)*30)] shadow-[inset_0_0_0_1px_rgb(255_255_255/.1)] focus-within:shadow-[0_0_0_calc(var(--u)*4)_#fff]"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <circle cx="11" cy="11" r="6.5" />
            <path d="m16 16 4.5 4.5" />
          </svg>
          <input
            ref={input}
            type="search"
            value={text}
            onChange={(event) => setText(event.target.value)}
            placeholder={t('palette.placeholder')}
            aria-label={t('palette.placeholder')}
            className="h-full min-w-0 flex-1 bg-transparent text-18 font-medium text-tx outline-none placeholder:text-white/55 [&::-webkit-search-cancel-button]:hidden"
          />
          {text ? (
            <button
              type="button"
              onClick={() => {
                setText('')
                input.current?.focus()
              }}
              aria-label={t('search.clear')}
              className="grid h-9 w-9 flex-none place-items-center rounded-full text-tx2 transition-colors hover:bg-white/10 hover:text-tx"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>
          ) : null}
          <button type="submit" className="h-[max(40px,calc(var(--u)*64))] rounded-full bg-white/14 px-[calc(var(--u)*20)] text-14 font-semibold transition-colors hover:bg-white hover:text-ink">
            {t('search.go')}
          </button>
        </form>
        {query ? (
          <span className="text-14 font-medium text-white/55">
            {found === 0 ? t('search.noneCatalog') : t('search.matches', { n: found })}
          </span>
        ) : null}
      </div>

      {query ? (
        <>
          {peopleHits.length > 0 ? (
            <Row title={t('detail.castTitle')}>
              {peopleHits.map((person) => (
                <PersonCard key={person.id} id={person.id} name={person.name} profile={person.profile} note={person.known} onOpen={() => openPerson(person)} />
              ))}
            </Row>
          ) : null}
          {channelHits.length > 0 ? (
            <Row title={t('row.liveTv')}>
              {channelHits.map((channel) => (
                <ChannelCard key={channel.id} channel={channel} guide={guide.get(channel.id) ?? null} onPlay={() => playChannel(channel)} />
              ))}
            </Row>
          ) : null}
          {filmHits.length > 0 ? <Row title={t('row.providerMovies')}>{filmHits.map(posterCard)}</Row> : null}
          {seriesHits.length > 0 ? <Row title={t('row.providerSeries')}>{seriesHits.map(posterCard)}</Row> : null}
        </>
      ) : (
        <div className="pt-[calc(var(--u)*4)]">
          <RecentSearches queries={recentSearches.queries} onPick={pickSearch} onRemove={removeSearch} onClear={clearSearches} />
          {chart.length > 0 ? (
            <Row title={t('search.popular')}>
              {chart.map((item, i) => (
                <div key={`${item.kind}-${item.id}`} className="relative w-[var(--wide-w)] flex-none pl-[calc(var(--wide-w)-var(--poster-w))]">
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute bottom-[calc(var(--u)*46)] left-0 text-[calc(var(--u)*150)] leading-none font-bold tracking-[-0.06em] text-transparent"
                    style={{ WebkitTextStroke: '2px rgb(255 255 255 / .35)' }}
                  >
                    {i + 1}
                  </span>
                  <div className="relative">
                    <PosterCard title={item.title} image={poster(item.poster)} kind={item.kind} rating={item.rating} meta={item.year} onOpen={() => onOpenTmdb(item)} />
                  </div>
                </div>
              ))}
            </Row>
          ) : null}
          {genreTiles.length > 0 ? (
            <Row title={t('search.genres')}>
              {genreTiles.map((genre, i) => (
                <button
                  key={genre.id}
                  type="button"
                  onClick={() => onOpenGenre(genre)}
                  className="flex h-[max(68px,calc(var(--u)*96))] w-[var(--wide-w)] flex-none items-center rounded-[calc(var(--u)*22)] px-[calc(var(--u)*24)] text-left text-16 font-semibold transition-[transform,box-shadow] duration-150 hover:scale-[1.035] hover:shadow-[0_0_0_calc(var(--u)*4)_#fff]"
                  style={{ backgroundImage: `linear-gradient(135deg, ${GENRE_TONES[i % GENRE_TONES.length]}, var(--color-surf))` }}
                >
                  {genre.name}
                </button>
              ))}
            </Row>
          ) : null}
          {people.length > 0 ? (
            <Row title={t('row.people')}>
              {people.map((person) => (
                <PersonCard key={person.id} id={person.id} name={person.name} profile={person.profile} note={person.titles[0]?.title} onOpen={() => onOpenPerson({ id: person.id, name: person.name })} />
              ))}
            </Row>
          ) : null}
        </div>
      )}
    </main>
  )
}
