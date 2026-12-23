import { useEffect, useMemo, useRef, useState } from 'react'
import { useT } from '@/i18n'
import { AnimatedList } from './fx/AnimatedList'
import { Art } from './Art'
import { splitTitleYear } from '@shared/title'
import { norm } from '@/lib/match'
import { poster } from '@/lib/img'
import type { Channel, Genre, PersonHit, VodItem } from '@shared/types'
import { useProviderPosters } from '@/hooks/useProviderPosters'
import { useTitleGroups } from '@/hooks/useTitleGroups'
import { useTitleMeta } from '@/hooks/useTitleMeta'
import { useTmdbAtProvider } from '@/hooks/useTmdbAtProvider'
import { onePerTitle } from '@/lib/titleGroups'
import { entryKey } from '@/lib/tmdbAtProvider'
import type { ProviderIndex } from '@/lib/providerIndex'
import type { RecentSearches } from '@/hooks/useRecentSearches'
import { ChannelLogo } from './ChannelLogo'
import { RecentSearchList } from './RecentSearchList'
import { TitleArt } from './TitleArt'

export interface PaletteHit {
  id: string
  label: string
  kindLabel: string
  image: string | null
  /** Titles and people show a poster to tell them apart by; a channel shows its logo on a plate. */
  art: 'poster' | 'logo'
  /** A provider's title: drawn as its typographic poster when it has no artwork, once the lookup has answered. */
  title?: { name: string; kind: 'vod' | 'series'; pending: boolean }
  run: () => void
}

interface SearchPaletteProps {
  open: boolean
  onClose: () => void
  channels: Channel[]
  vod: VodItem[]
  series: VodItem[]
  /** TMDB's genres in the interface's language, for the line under a title. */
  genres: readonly Genre[]
  onPlayChannel: (channel: Channel) => void
  onPlayVod: (item: VodItem) => void
  /** Opens a person's own work, for when the text was a name. */
  onOpenPerson: (person: { id: number; name: string }) => void
  onSeeAll: (query: string) => void
  /** The catalogue's title index, so a search finds titles by the names TMDB knows them by too. */
  providerIndex: ProviderIndex | null
  /** Prefilled when the palette is opened from a detail page. */
  initialQuery?: string
  /**
   * Titles typed out as examples while the field is empty. They are ones the
   * provider carries, so typing one in always finds something.
   */
  hints: string[]
  /** Listed while the field is empty. */
  recentSearches: RecentSearches
}

const LIMIT_PER_GROUP = 4

/** ⌘K palette: provider channels and VOD are matched locally, TMDB is queried for discovery. */
export function SearchPalette({
  open,
  onClose,
  channels,
  vod,
  series,
  genres,
  onPlayChannel,
  onPlayVod,
  onOpenPerson,
  onSeeAll,
  providerIndex,
  initialQuery = '',
  hints,
  recentSearches
}: SearchPaletteProps): React.JSX.Element | null {
  const t = useT()
  const metaOf = useTitleMeta(genres)
  const groups = useTitleGroups()
  const [query, setQuery] = useState('')
  const [peopleHits, setPeopleHits] = useState<PersonHit[]>([])
  const [cursor, setCursor] = useState(0)
  const [typed, setTyped] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (open) {
      setQuery(initialQuery)
      inputRef.current?.focus()
    } else {
      setQuery('')
      setPeopleHits([])
      setCursor(0)
    }
  }, [open, initialQuery])

  /* Joined into one value so the effect restarts when the titles change, not
     whenever the parent hands over a new array holding the same ones. */
  const hintList = hints.join('\n')

  /* TextType hint while the field is empty. */
  useEffect(() => {
    const phrases = hintList ? hintList.split('\n') : []
    if (!open || query || phrases.length === 0) {
      setTyped('')
      return
    }
    let phrase = 0
    let char = 0
    let deleting = false
    let timer = 0
    const tick = (): void => {
      const word = phrases[phrase]
      setTyped(word.slice(0, char))
      if (!deleting) {
        char += 1
        if (char > word.length) {
          deleting = true
          timer = window.setTimeout(tick, 1600)
          return
        }
      } else {
        char -= 1
        if (char === 0) {
          deleting = false
          phrase = (phrase + 1) % phrases.length
        }
      }
      timer = window.setTimeout(tick, deleting ? 26 : 62)
    }
    tick()
    return () => window.clearTimeout(timer)
  }, [open, query, hintList])

  useEffect(() => {
    if (!query.trim()) {
      setPeopleHits([])
      return
    }
    const timer = window.setTimeout(() => {
      window.elembi.tmdb
        .searchPeople(query)
        .then((r) => setPeopleHits(r ?? []))
        .catch(() => setPeopleHits([]))
    }, 260)
    return () => window.clearTimeout(timer)
  }, [query])

  /* The panel's own names first: they show at once, before TMDB answers. */
  const localTitles = useMemo(() => {
    const q = norm(query)
    return q ? onePerTitle([...vod, ...series].filter((v) => norm(v.name).includes(q)), groups, LIMIT_PER_GROUP) : []
  }, [query, vod, series, groups])
  const listed = useMemo(() => new Set(localTitles.map(groups.keyOf)), [localTitles, groups])
  /* Then what TMDB knows by another name: "room" finds the panel's "Oda". */
  const viaTmdb = useTmdbAtProvider(query, providerIndex, listed)
  const providerTitles = useMemo(
    () => [...localTitles, ...viaTmdb.items.slice(0, LIMIT_PER_GROUP)],
    [localTitles, viaTmdb.items]
  )
  /* Many panel entries have no cover, or a broken one, though TMDB has the film's poster, as its page shows. */
  const tmdbPosters = useProviderPosters(providerTitles)

  const hits = useMemo<PaletteHit[]>(() => {
    const q = norm(query)
    if (!q) return []
    const channelHits = channels
      .filter((c) => norm(c.name).includes(q))
      .slice(0, LIMIT_PER_GROUP)
      .map<PaletteHit>((c) => ({
        id: `ch-${c.id}`,
        label: c.name,
        kindLabel: t('palette.live', { group: c.group }),
        image: c.logo,
        art: 'logo',
        run: () => onPlayChannel(c)
      }))
    const providerHits = providerTitles.map<PaletteHit>((v) => ({
      id: `${v.kind}-${v.id}`,
      label: splitTitleYear(v.name).title,
      kindLabel: [v.kind === 'vod' ? t('hero.kind.movie') : t('hero.kind.tv'), metaOf(v)].filter(Boolean).join(' · '),
      image: poster(tmdbPosters.paths.get(entryKey(v)), 'w185') ?? (tmdbPosters.resolved.has(entryKey(v)) ? v.cover : null),
      art: 'poster',
      title: { name: v.name, kind: v.kind, pending: !tmdbPosters.resolved.has(entryKey(v)) },
      run: () => onPlayVod(v)
    }))
    /* Only what the provider carries is listed: a title it does not have cannot be watched here. */
    /* People first: typing a name means the name, not a film with it in the title. */
    const personHits = peopleHits.map<PaletteHit>((p) => ({
      id: `person-${p.id}`,
      label: p.name,
      kindLabel: p.known ? `${t('palette.person')} · ${p.known}` : t('palette.person'),
      image: p.profile,
      art: 'poster',
      run: () => onOpenPerson({ id: p.id, name: p.name })
    }))
    return [...personHits, ...channelHits, ...providerHits]
  }, [query, channels, providerTitles, tmdbPosters, peopleHits, metaOf, onPlayChannel, onPlayVod, onOpenPerson])

  useEffect(() => setCursor(0), [query])

  if (!open) return null

  /* Before anything is typed the arrows move through the last searches, and Enter makes one again. */
  const offered = query.trim() ? [] : recentSearches.queries
  const rowCount = offered.length || hits.length
  const pickSearch = (search: string): void => {
    setQuery(search)
    inputRef.current?.focus()
  }
  const removeSearch = (search: string): void => {
    recentSearches.remove(search)
    /* The row that had the focus is gone; the last one may have been the cursor's. */
    setCursor((c) => Math.max(0, Math.min(c, offered.length - 2)))
    inputRef.current?.focus()
  }
  const openHit = (hit: PaletteHit): void => {
    recentSearches.remember(query)
    hit.run()
    onClose()
  }

  const onKey = (e: React.KeyboardEvent): void => {
    if (e.key === 'Escape') onClose()
    if (e.key === 'ArrowDown') { e.preventDefault(); setCursor((c) => Math.max(0, Math.min(c + 1, rowCount - 1))) }
    if (e.key === 'ArrowUp') { e.preventDefault(); setCursor((c) => Math.max(c - 1, 0)) }
    if (e.key === 'Enter' && offered[cursor]) pickSearch(offered[cursor])
    else if (e.key === 'Enter' && hits[cursor]) openHit(hits[cursor])
  }

  return (
    <div className="win-clip fixed inset-0 z-90 flex items-start justify-center bg-black/55 px-4 pt-[12vh]" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t('shell.search')}
        className="glass w-full max-w-[680px] overflow-hidden rounded-[var(--radius-panel)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-white/8 px-5 py-4">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="flex-none text-tx3" aria-hidden="true">
            <circle cx="11" cy="11" r="7" />
            <path d="M20 20l-4-4" />
          </svg>
          <label className="flex-1">
            <span className="sr-only">{t('shell.search')}</span>
            <input
              ref={inputRef}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={onKey}
              placeholder={typed || t('palette.placeholder')}
              className="w-full bg-transparent text-18 font-medium outline-none placeholder:text-tx3"
            />
          </label>
          <kbd className="rounded-[6px] bg-white/10 px-1.5 py-0.5 font-sans text-12 font-semibold text-tx2">⌘K</kbd>
        </div>

        <div className="scroll-list max-h-[62vh] p-2">
          {offered.length > 0 ? (
            <RecentSearchList
              queries={offered}
              cursor={cursor}
              onCursor={setCursor}
              onPick={pickSearch}
              onRemove={removeSearch}
              onClear={() => {
                recentSearches.clear()
                inputRef.current?.focus()
              }}
            />
          ) : hits.length === 0 ? (
            <p className="px-2 py-6 text-center text-14 font-medium text-tx3">
              {query ? t('palette.none') : t('palette.placeholder')}
            </p>
          ) : (
            <AnimatedList>
              {hits.map((hit, i) => (
                <button
                  key={hit.id}
                  type="button"
                  onMouseEnter={() => setCursor(i)}
                  onClick={() => openHit(hit)}
                  className={`flex w-full items-center gap-3.5 rounded-[14px] px-2.5 py-2 text-left ${i === cursor ? 'bg-white/10' : ''}`}
                >
                  {/* Big enough to know a film by its poster, which is how people tell same-named titles apart. */}
                  {hit.art === 'poster' ? (
                    <Art
                      src={hit.image}
                      alt=""
                      shape="box"
                      flat
                      className="h-[72px] w-[48px] shrink-0 rounded-[7px]"
                      fallback={hit.title && !hit.title.pending ? <TitleArt name={hit.title.name} kind={hit.title.kind} compact /> : null}
                    />
                  ) : (
                    /* The plate channels have everywhere else, with the name's initials when the panel sends no logo. */
                    <span className="relative flex h-[44px] w-[72px] shrink-0 items-center justify-center overflow-hidden rounded-[8px] bg-plate">
                      <ChannelLogo name={hit.label} logo={hit.image} size={15} />
                    </span>
                  )}
                  <span className="flex min-w-0 flex-1 flex-col gap-1">
                    <span className="truncate text-14 font-semibold">{hit.label}</span>
                    <span className="truncate text-12 font-medium text-tx3">{hit.kindLabel}</span>
                  </span>
                </button>
              ))}
            </AnimatedList>
          )}
        </div>

        {query.trim() ? (
          <button
            type="button"
            onClick={() => {
              recentSearches.remember(query)
              onSeeAll(query)
              onClose()
            }}
            className="flex w-full items-center gap-2 border-t border-white/8 px-5 py-3 text-left text-14 font-semibold text-tx hover:bg-white/8"
          >
            {t('search.allFor', { query })}
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden="true">
              <path d="m9 6 6 6-6 6" />
            </svg>
          </button>
        ) : null}

        <div className="flex gap-4 border-t border-white/8 px-5 py-2.5 text-12 font-medium text-tx3">
          <span>{t('palette.browse')}</span>
          <span>{t('palette.open')}</span>
          <span>{t('palette.close')}</span>
        </div>
      </div>
    </div>
  )
}
