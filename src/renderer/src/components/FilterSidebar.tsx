import { useState } from 'react'
import type { DiscoverFilters, DiscoverKind, Genre } from '@shared/types'
import { useT, type Key } from '@/i18n'

interface FilterSidebarProps {
  filters: DiscoverFilters
  genres: Genre[]
  filteredLocally: boolean
  /** A text search is on: its results follow the content type only, so the rest rests. */
  searching: boolean
  onChange: (patch: Partial<DiscoverFilters>) => void
  onReset: () => void
}

const KINDS: { kind: DiscoverKind; key: Key }[] = [
  { kind: 'all', key: 'filter.kind.all' },
  { kind: 'movie', key: 'filter.kind.movie' },
  { kind: 'tv', key: 'filter.kind.tv' }
]

const LANGUAGES: { value: string; key: Key }[] = [
  { value: '', key: 'filter.allLanguages' },
  { value: 'tr', key: 'lang.tr' },
  { value: 'en', key: 'lang.en' },
  { value: 'ko', key: 'lang.ko' },
  { value: 'ja', key: 'lang.ja' },
  { value: 'es', key: 'lang.es' },
  { value: 'fr', key: 'lang.fr' },
  { value: 'de', key: 'lang.de' },
  { value: 'it', key: 'lang.it' }
]

const RATINGS = [0, 6, 7, 8]
const VOTES = [0, 50, 200, 1000, 5000]
const CURRENT_YEAR = new Date().getFullYear()
const YEARS = Array.from({ length: CURRENT_YEAR - 1949 }, (_, i) => CURRENT_YEAR - i)
/** The genres shown before "n more": enough for the usual picks without pushing the other filters off screen. */
const GENRES_SHOWN = 7

const SELECT =
  'h-[38px] w-full appearance-none rounded-[10px] border border-line bg-surf pr-8 pl-3.5 text-[13px] font-semibold text-tx outline-none focus-visible:border-tx/50'

function Section({ label, children }: { label: string; children: React.ReactNode }): React.JSX.Element {
  return (
    <div className="flex flex-col gap-2.5">
      <span className="text-[13px] font-semibold text-tx2">{label}</span>
      {children}
    </div>
  )
}

function Chevron(): React.JSX.Element {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-tx2"
      aria-hidden="true"
    >
      <path d="m6 9 6 6 6-6" />
    </svg>
  )
}

/** A row of options of which one is on, as the canvas draws them: the chosen one white on the dark well. */
function Segmented<T extends string | number>({
  label,
  options,
  value,
  onSelect
}: {
  label: string
  options: { value: T; text: string }[]
  value: T
  onSelect: (value: T) => void
}): React.JSX.Element {
  return (
    <div role="group" aria-label={label} className="flex h-9 items-center gap-0.5 self-start rounded-[11px] border border-line bg-surf p-1">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={option.value === value}
          onClick={() => onSelect(option.value)}
          className={`h-7 rounded-[8px] px-3.5 text-[13px] font-semibold transition-colors ${
            option.value === value ? 'bg-tx text-ink' : 'text-tx2 hover:text-tx'
          }`}
        >
          {option.text}
        </button>
      ))}
    </div>
  )
}

/**
 * The Discover page's filters down its left (canvas S02): what to list, its
 * genres as a checklist, the years, the lowest score, the votes and the
 * language. Every control maps to a TMDB discover parameter; only what the
 * provider carries is listed.
 */
export function FilterSidebar({
  filters,
  genres,
  filteredLocally,
  searching,
  onChange,
  onReset
}: FilterSidebarProps): React.JSX.Element {
  const t = useT()
  const [allGenres, setAllGenres] = useState(false)
  /* Shared genres carry one id for both kinds, so the combined list is the two lists with those counted once. */
  const kindGenres =
    filters.kind === 'all'
      ? genres.filter((g, i) => genres.findIndex((other) => other.id === g.id) === i)
      : genres.filter((g) => g.kind === filters.kind)
  /* A chosen genre stays in view even when it sorts below the fold. */
  const shownGenres = allGenres ? kindGenres : kindGenres.filter((g, i) => i < GENRES_SHOWN || filters.genreIds.includes(g.id))
  const hiddenGenres = kindGenres.length - shownGenres.length
  const toggleGenre = (id: number): void =>
    onChange({ genreIds: filters.genreIds.includes(id) ? filters.genreIds.filter((g) => g !== id) : [...filters.genreIds, id] })

  return (
    <aside
      aria-label={t('filter.title')}
      className="scroll-y sticky top-[66px] flex max-h-[calc(100dvh-66px)] w-[264px] flex-none flex-col gap-[22px] self-start border-r border-line pt-6 pr-6 pb-10"
    >
      <Section label={t('filter.content')}>
        <Segmented
          label={t('filter.content')}
          options={KINDS.map(({ kind, key }) => ({ value: kind, text: t(key) }))}
          value={filters.kind}
          onSelect={(kind) => onChange({ kind, genreIds: [] })}
        />
      </Section>

      {searching ? <p className="-mt-2 text-[12.5px] leading-snug text-tx2">{t('filter.searchNote')}</p> : null}

      {/* While a text search runs these do not apply to what is listed, so they rest out of reach. */}
      <div inert={searching} className={`flex flex-col gap-[22px] transition-opacity ${searching ? 'opacity-40' : ''}`}>
        {kindGenres.length > 0 ? (
          <Section label={t('filter.genres')}>
            <div className="-mt-1 flex flex-col">
              {shownGenres.map((genre) => {
                const on = filters.genreIds.includes(genre.id)
                return (
                  <label
                    key={`${genre.kind}-${genre.id}`}
                    className={`flex h-8 cursor-pointer items-center gap-2.5 text-[14px] ${on ? 'text-tx' : 'text-tx2 hover:text-tx'}`}
                  >
                    <input type="checkbox" checked={on} onChange={() => toggleGenre(genre.id)} className="peer sr-only" />
                    <span
                      className={`grid h-[18px] w-[18px] flex-none place-items-center rounded-[5px] peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-tx ${
                        on ? 'bg-tx text-ink' : 'border-[1.5px] border-white/30'
                      }`}
                      aria-hidden="true"
                    >
                      {on ? (
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6">
                          <path d="M5 12l5 5 9-10" />
                        </svg>
                      ) : null}
                    </span>
                    {genre.name}
                  </label>
                )
              })}
              {hiddenGenres > 0 || allGenres ? (
                <button
                  type="button"
                  onClick={() => setAllGenres((all) => !all)}
                  aria-expanded={allGenres}
                  className="mt-1 self-start text-[13px] font-semibold text-acc hover:underline"
                >
                  {allGenres ? t('filter.fewerGenres') : t('filter.moreGenres', { n: hiddenGenres })}
                </button>
              ) : null}
            </div>
          </Section>
        ) : null}

        <Section label={t('filter.year')}>
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <select
                aria-label={t('filter.yearFrom')}
                value={filters.yearFrom ?? ''}
                onChange={(e) => onChange({ yearFrom: e.target.value ? Number(e.target.value) : null })}
                className={SELECT}
              >
                <option value="">—</option>
                {YEARS.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
              <Chevron />
            </div>
            <span className="text-tx2" aria-hidden="true">
              –
            </span>
            <div className="relative flex-1">
              <select
                aria-label={t('filter.yearTo')}
                value={filters.yearTo ?? ''}
                onChange={(e) => onChange({ yearTo: e.target.value ? Number(e.target.value) : null })}
                className={SELECT}
              >
                <option value="">—</option>
                {YEARS.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
              <Chevron />
            </div>
          </div>
        </Section>

        <Section label={t('filter.minScore')}>
          <Segmented
            label={t('filter.minScore')}
            options={RATINGS.map((r) => ({ value: r, text: r === 0 ? t('filter.any') : `${r}+` }))}
            value={filters.minRating ?? 0}
            onSelect={(r) => onChange({ minRating: r || null })}
          />
        </Section>

        <Section label={t('filter.minVotes')}>
          <div className="relative">
            <select
              aria-label={t('filter.minVotes')}
              value={filters.minVotes ?? 0}
              onChange={(e) => onChange({ minVotes: Number(e.target.value) || null })}
              className={SELECT}
            >
              {VOTES.map((v) => (
                <option key={v} value={v}>
                  {v === 0 ? t('filter.any') : `${v}+`}
                </option>
              ))}
            </select>
            <Chevron />
          </div>
        </Section>

        <Section label={t('filter.lang')}>
          <div className="relative">
            <select
              aria-label={t('filter.lang')}
              value={filters.language ?? ''}
              onChange={(e) => onChange({ language: e.target.value || null })}
              className={SELECT}
            >
              {LANGUAGES.map((l) => (
                <option key={l.value} value={l.value}>
                  {t(l.key)}
                </option>
              ))}
            </select>
            <Chevron />
          </div>
        </Section>
      </div>


      <div className="flex flex-col gap-1.5 text-[12.5px] text-tx2">
        {filteredLocally ? <span>{t('filter.localNote')}</span> : null}
        {filters.keywordIds.length > 0 ? <span>{t('filter.keywordsSelected', { n: filters.keywordIds.length })}</span> : null}
      </div>

      <button type="button" onClick={onReset} className="self-start text-[13px] font-semibold text-tx2 hover:text-tx">
        {t('filter.clear')}
      </button>
    </aside>
  )
}
