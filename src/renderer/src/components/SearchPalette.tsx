import { useEffect, useMemo, useRef, useState } from 'react'
import { useT } from '@/i18n'
import { AnimatedList } from './fx/AnimatedList'
import { Art } from './Art'
import { norm } from '@/lib/match'
import { poster } from '@/lib/img'
import type { Channel, PersonHit, TmdbItem, VodItem } from '@shared/types'
import { useTmdbAtProvider } from '@/hooks/useTmdbAtProvider'
import { entryKey, hitKey } from '@/lib/tmdbAtProvider'
import type { ProviderIndex } from '@/lib/providerIndex'
import { ChannelLogo } from './ChannelLogo'

export interface PaletteHit {
  id: string
  label: string
  kindLabel: string
  image: string | null
  /** Titles and people show a poster to tell them apart by; a channel shows its logo on a plate. */
  art: 'poster' | 'logo'
  run: () => void
}

interface SearchPaletteProps {
  open: boolean
  onClose: () => void
  channels: Channel[]
  vod: VodItem[]
  series: VodItem[]
  onPlayChannel: (channel: Channel) => void
  onPlayVod: (item: VodItem) => void
  onOpenTmdb: (item: TmdbItem) => void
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
}

const LIMIT_PER_GROUP = 4

/** ⌘K palette: provider channels and VOD are matched locally, TMDB is queried for discovery. */
export function SearchPalette({
  open,
  onClose,
  channels,
  vod,
  series,
  onPlayChannel,
  onPlayVod,
  onOpenTmdb,
  onOpenPerson,
  onSeeAll,
  providerIndex,
  initialQuery = '',
  hints
}: SearchPaletteProps): React.JSX.Element | null {
  const t = useT()
  const [query, setQuery] = useState('')
  const [tmdbHits, setTmdbHits] = useState<TmdbItem[]>([])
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
      setTmdbHits([])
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
      setTmdbHits([])
      setPeopleHits([])
      return
    }
    const timer = window.setTimeout(() => {
      window.elembi.tmdb
        .search(query)
        .then((r) => setTmdbHits(r.slice(0, LIMIT_PER_GROUP)))
        .catch(() => setTmdbHits([]))
      /* Same endpoint as the titles above, answered from its cache. */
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
    return q ? [...vod, ...series].filter((v) => norm(v.name).includes(q)).slice(0, LIMIT_PER_GROUP) : []
  }, [query, vod, series])
  const listed = useMemo(() => new Set(localTitles.map(entryKey)), [localTitles])
  /* Then what TMDB knows by another name: "room" finds the panel's "Oda". */
  const viaTmdb = useTmdbAtProvider(query, providerIndex, listed)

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
    const providerHits = [...localTitles, ...viaTmdb.items.slice(0, LIMIT_PER_GROUP)].map<PaletteHit>((v) => ({
      id: `${v.kind}-${v.id}`,
      label: v.name,
      kindLabel: v.kind === 'vod' ? t('fav.kind.vod') : t('fav.kind.series'),
      image: v.cover,
      art: 'poster',
      run: () => onPlayVod(v)
    }))
    /* A TMDB hit the panel carries is listed above as something to play, not again as a TMDB page. */
    const discoveryHits = tmdbHits
      .filter((item) => !viaTmdb.byHit.has(hitKey(item.kind, item.id)))
      .map<PaletteHit>((item) => ({
        id: `tmdb-${item.kind}-${item.id}`,
        label: item.title,
        kindLabel: `${t(item.kind === 'tv' ? 'fav.kind.tv' : 'fav.kind.movie')} · TMDB${item.year ? ` ${item.year}` : ''}`,
        image: poster(item.poster, 'w185'),
        art: 'poster',
        run: () => onOpenTmdb(item)
      }))
    /* People first: typing a name means the name, not a film with it in the title. */
    const personHits = peopleHits.map<PaletteHit>((p) => ({
      id: `person-${p.id}`,
      label: p.name,
      kindLabel: p.known ? `oyuncu · ${p.known}` : 'oyuncu · TMDB',
      image: p.profile,
      art: 'poster',
      run: () => onOpenPerson({ id: p.id, name: p.name })
    }))
    return [...personHits, ...channelHits, ...providerHits, ...discoveryHits]
  }, [query, channels, localTitles, viaTmdb, tmdbHits, peopleHits, onPlayChannel, onPlayVod, onOpenTmdb, onOpenPerson])

  useEffect(() => setCursor(0), [query])

  if (!open) return null

  const onKey = (e: React.KeyboardEvent): void => {
    if (e.key === 'Escape') onClose()
    if (e.key === 'ArrowDown') { e.preventDefault(); setCursor((c) => Math.min(c + 1, hits.length - 1)) }
    if (e.key === 'ArrowUp') { e.preventDefault(); setCursor((c) => Math.max(c - 1, 0)) }
    if (e.key === 'Enter' && hits[cursor]) { hits[cursor].run(); onClose() }
  }

  return (
    <div className="win-clip fixed inset-0 z-90 flex items-start justify-center bg-ink/70 px-4 pt-[14vh] backdrop-blur-[6px]" onClick={onClose}>
      <div
        className="w-full max-w-[640px] overflow-hidden rounded-[18px] border border-white/12 bg-ink2/92 shadow-[0_40px_90px_-30px_rgba(0,0,0,.9)] backdrop-blur-[26px]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2.5 border-b border-line px-4 py-3.5">
          <span className="mono rounded-[4px] bg-white/10 px-1.5 py-0.5 text-[10px] text-acc">⌘K</span>
          <label className="flex-1">
            <span className="sr-only">Ara</span>
            <input
              ref={inputRef}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={onKey}
              placeholder={typed || t('palette.placeholder')}
              className="mono w-full bg-transparent text-[14px] outline-none placeholder:text-tx3"
            />
          </label>
        </div>

        <div className="max-h-[62vh] overflow-y-auto p-2">
          {hits.length === 0 ? (
            <p className="px-2 py-6 text-center text-[13px] text-tx3">
              {query ? t('palette.none') : t('palette.placeholder')}
            </p>
          ) : (
            <AnimatedList>
              {hits.map((hit, i) => (
                <button
                  key={hit.id}
                  type="button"
                  onMouseEnter={() => setCursor(i)}
                  onClick={() => { hit.run(); onClose() }}
                  className={`flex w-full items-center gap-3.5 rounded-[11px] px-2.5 py-2 text-left ${
                    i === cursor ? 'bg-acc/12 shadow-[inset_2px_0_0_var(--color-acc)]' : ''
                  }`}
                >
                  {/* Big enough to know a film by its poster, which is how people tell same-named titles apart. */}
                  {hit.art === 'poster' ? (
                    <Art src={hit.image} alt="" shape="box" flat className="h-[72px] w-[48px] shrink-0 rounded-[7px]" />
                  ) : (
                    /* The plate channels have everywhere else, with the name's initials when the panel sends no logo. */
                    <span className="flex h-[44px] w-[72px] shrink-0 items-center justify-center overflow-hidden rounded-[8px] bg-plate px-2 py-1.5">
                      <ChannelLogo name={hit.label} logo={hit.image} size={15} />
                    </span>
                  )}
                  <span className="flex min-w-0 flex-1 flex-col gap-1">
                    <span className="truncate text-[14.5px] font-semibold">{hit.label}</span>
                    <span className="mono truncate text-[10px] tracking-[0.08em] text-tx3 uppercase">{hit.kindLabel}</span>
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
              onSeeAll(query)
              onClose()
            }}
            className="flex w-full items-center gap-2 border-t border-line px-4 py-2.5 text-left text-[12.5px] font-bold text-acc hover:bg-acc/8"
          >
            {t('search.allFor', { query })}
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden="true">
              <path d="m9 6 6 6-6 6" />
            </svg>
          </button>
        ) : null}

        <div className="mono flex gap-4 border-t border-line bg-white/3 px-4 py-2 text-[10px] text-tx3">
          <span>{t('palette.browse')}</span>
          <span>{t('palette.open')}</span>
          <span>{t('palette.close')}</span>
        </div>
      </div>
    </div>
  )
}
