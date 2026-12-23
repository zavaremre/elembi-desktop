import { useState, type ReactNode } from 'react'
import { useT } from '@/i18n'
import { RelatedRow } from '../RelatedRow'
import { RelatedRowsPending } from '../RelatedRowsPending'
import { TrailerModal } from '../TrailerModal'
import { WatchOptionsPanel } from '../WatchOptionsPanel'
import { BackdropCard } from './BackdropCard'
import { CastGrid } from './CastGrid'
import { CastSheet } from './CastSheet'
import { CreditsList } from './CreditsList'
import { DirectorFilms } from './DirectorFilms'
import { FilmActions } from './FilmActions'
import { FilmLayout } from './FilmLayout'
import { MatchStatus } from './MatchStatus'
import { PlotCard } from './PlotCard'
import { SeriesFilmCard } from './SeriesFilmCard'
import { TitleCard } from './TitleCard'
import { TrailerCard } from './TrailerCard'
import { VersionList } from './VersionList'
import type { Favorites } from '@/hooks/useFavorites'
import { useFilmCopy } from '@/hooks/useFilmCopy'
import { useFinished } from '@/hooks/useFinished'
import { useRelatedRows, type RelatedCatalogue, type RelatedRowView } from '@/hooks/useRelatedRows'
import { useWatchedMark } from '@/hooks/useWatchedMark'
import { filmGrid, gridHas, type FilmCard, type FilmCell } from '@/lib/filmGrid'
import { score } from '@/lib/fmt'
import { backdrop, poster } from '@/lib/img'
import type { ProviderMatchState } from '@/lib/match'
import { shareText } from '@/lib/shareText'
import { filmCredits, genreText, runtimeText } from '@/lib/titleFacts'
import { versionRows, versionWords } from '@/lib/versions'
import type { Progress, TmdbDetail, TmdbItem, VodItem } from '@shared/types'

interface FilmDetailProps {
  detail: TmdbDetail
  match: ProviderMatchState
  /** The provider's copies of the film; empty when it has none. */
  versions: readonly VodItem[]
  progress: Progress[]
  favorites: Favorites
  /** Only titles the provider carries are offered as related watching. */
  isPlayable: (item: TmdbItem) => boolean
  catalogue: RelatedCatalogue
  onPlay: (film: VodItem) => void
  onOpenItem: (item: TmdbItem) => void
  onOpenVod: (item: VodItem) => void
  onPerson: (person: { id: number; name: string }) => void
  onManualSearch: (title: string) => void
  onHistoryChange: () => void
  onBack: (() => void) | null
}

/** The director's films stand in a card only when they fill it; fewer are a rail with the other related rows. */
const DIRECTOR_CARD_MIN = 4

/** A film TMDB knows (board "Film 5 · Bento"): the picture, then a card for each thing there is to say about it. */
export function FilmDetail({
  detail,
  match,
  versions,
  progress,
  favorites,
  isPlayable,
  catalogue,
  onPlay,
  onOpenItem,
  onOpenVod,
  onPerson,
  onManualSearch,
  onHistoryChange,
  onBack
}: FilmDetailProps): React.JSX.Element {
  const t = useT()
  const [isTrailerOpen, setTrailerOpen] = useState(false)
  const [isCastOpen, setCastOpen] = useState(false)
  const [marks, setMarks] = useState(0)

  const found = match.kind === 'found' ? match.item : null
  const finished = useFinished(progress, marks)
  const related = useRelatedRows(detail, found, catalogue, progress, isPlayable, finished)
  const copy = useFilmCopy(versions, found, progress)
  const art = poster(detail.poster, 'w500')
  const watched = useWatchedMark({
    versions,
    chosen: copy.chosen,
    finished,
    image: art,
    runtime: detail.runtime,
    onChange: () => {
      setMarks((count) => count + 1)
      onHistoryChange()
    }
  })

  /* An answer from a main process older than this window (npm run dev) has the ten of the cast only. */
  const cast = detail.fullCast ?? detail.cast ?? []
  const credits = filmCredits(detail, t)
  const director = detail.directors.find((person) => person.job === 'Director')
  const directorRow = related.rows.find((row) => row.kind === 'person')
  const isListed = (card: FilmCard): boolean => {
    switch (card) {
      case 'trailer':
        return Boolean(detail.trailerKey)
      case 'versions':
        return versions.length > 1 && copy.chosen !== null
      case 'plot':
        return Boolean(detail.overview)
      case 'credits':
        return credits.length > 0
      case 'series':
        return related.seriesFilm !== null
      case 'cast':
        return cast.length > 0
      case 'director':
        /* Until TMDB's lists are in, a film with a director keeps the place. */
        return related.isLoading ? Boolean(director) : (directorRow?.cards.length ?? 0) >= DIRECTOR_CARD_MIN
    }
  }
  const cards: readonly FilmCard[] = ['trailer', 'versions', 'plot', 'credits', 'series', 'cast', 'director']
  const grid = filmGrid(new Set(cards.filter(isListed)))

  const plotBesideCast = grid.rows.some((row) => row.some(({ card }) => card === 'plot') && row.some(({ card }) => card === 'cast')) ? detail.overview : null

  const drawCard = ({ card, span }: FilmCell): ReactNode => {
    if (card === 'trailer') {
      return <TrailerCard title={detail.title} image={backdrop(detail.secondBackdrop ?? detail.backdrop, 'w780') ?? art} onOpen={() => setTrailerOpen(true)} />
    }
    if (card === 'versions') {
      if (!copy.chosen) return null
      return <VersionList rows={versionRows(versions, versionWords(t))} picked={copy.chosen.id} onPick={copy.pick} />
    }
    /* The rest come together with TMDB's lists: which of them there are decides where each stands. */
    if (related.isLoading) return null
    switch (card) {
      case 'plot':
        return <PlotCard plot={detail.overview} />
      case 'credits':
        return (
          <TitleCard title={t('detail.about')}>
            <CreditsList rows={credits} />
          </TitleCard>
        )
      case 'series':
        return related.seriesFilm ? <SeriesFilmCard film={related.seriesFilm} isWide={grid.side.includes('series')} onOpen={onOpenItem} /> : null
      case 'cast':
        return <CastGrid cast={cast} span={span} plotBeside={plotBesideCast} onPerson={onPerson} onSeeAll={() => setCastOpen(true)} />
      case 'director':
        return directorRow ? (
          <DirectorFilms
            row={directorRow}
            span={span}
            facts={catalogue.facts}
            favorites={favorites}
            onOpenTmdb={onOpenItem}
            onOpenVod={onOpenVod}
            onSeeAll={director ? () => onPerson({ id: director.id, name: director.name }) : null}
          />
        ) : null
    }
  }

  const heart = { kind: 'tmdb-movie', id: detail.id, entry: found } as const
  /* What a card already shows is not shown again under it: the director's films, a series' only other film. */
  const isInCard = (row: RelatedRowView): boolean => {
    if (row.kind === 'person') return gridHas(grid, 'director')
    return row.kind === 'collection' && related.seriesFilm !== null && row.cards.length === 1
  }
  const rails = related.rows.filter((row) => !isInCard(row))

  return (
    <>
      <FilmLayout
        grid={grid}
        drawCard={drawCard}
        stage={
          <BackdropCard
            layout="film"
            onBack={onBack}
            head={{
              title: detail.title,
              logo: detail.logo,
              backdrop: detail.backdrop,
              poster: art,
              toneName: detail.title,
              rating: detail.rating > 0 ? score(detail.rating, t) : null,
              facts: [detail.year, runtimeText(detail.runtime, t), genreText(detail.genres)]
            }}
            actions={
              <FilmActions
                copy={copy}
                onPlay={onPlay}
                status={<MatchStatus match={match} />}
                heart={{
                  isSaved: favorites.has(heart),
                  onToggle: () => favorites.toggle({ ...heart, title: detail.title, image: art })
                }}
                watched={watched}
                reminder={found ? { item: found, title: detail.title, image: art } : null}
                share={shareText(detail.title, detail.year, detail.overview)}
              />
            }
          />
        }
        notice={
          match.kind === 'missing' || match.kind === 'unreleased' ? (
            <WatchOptionsPanel watch={detail.watch} onManualSearch={() => onManualSearch(detail.title)} />
          ) : null
        }
      >
        {related.isLoading ? <RelatedRowsPending kind="movie" /> : null}
        {rails.map((row) => (
          <RelatedRow key={row.kind} row={row} facts={catalogue.facts} favorites={favorites} onOpenTmdb={onOpenItem} onOpenVod={onOpenVod} />
        ))}
      </FilmLayout>

      <CastSheet open={isCastOpen} cast={cast} onClose={() => setCastOpen(false)} onPerson={onPerson} />
      {isTrailerOpen && detail.trailerKey ? (
        <TrailerModal youtubeKey={detail.trailerKey} title={detail.title} onClose={() => setTrailerOpen(false)} />
      ) : null}
    </>
  )
}
