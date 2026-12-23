import { useState, type ReactNode } from 'react'
import { useT } from '@/i18n'
import { TrailerModal } from '../TrailerModal'
import { WatchOptionsPanel } from '../WatchOptionsPanel'
import { BackdropCard } from './BackdropCard'
import { DirectorCard } from './DirectorCard'
import { FilmActions } from './FilmActions'
import { FilmLayout } from './FilmLayout'
import { GalleryCard } from './GalleryCard'
import { GalleryPill } from './GalleryPill'
import { GalleryViewer } from './GalleryViewer'
import { MatchStatus } from './MatchStatus'
import { SeriesFilmCard } from './SeriesFilmCard'
import { StillCard } from './StillCard'
import { TitleCards } from './TitleCards'
import { TrailerCard } from './TrailerCard'
import { VersionList } from './VersionList'
import type { Favorites } from '@/hooks/useFavorites'
import { useFilmCopy } from '@/hooks/useFilmCopy'
import { useFinished } from '@/hooks/useFinished'
import { useRelatedRows, type RelatedCatalogue } from '@/hooks/useRelatedRows'
import { useWatchedMark } from '@/hooks/useWatchedMark'
import { sideColumn, type SideCard } from '@/lib/filmGrid'
import { score } from '@/lib/fmt'
import { galleryTiles, notOnPage } from '@/lib/gallery'
import { backdrop, poster } from '@/lib/img'
import type { ProviderMatchState } from '@/lib/match'
import { shareText } from '@/lib/shareText'
import { filmCredits, genreText, runtimeText } from '@/lib/titleFacts'
import { versionRows, versionWords } from '@/lib/versions'
import type { Progress, TitlePicture, TmdbDetail, TmdbItem, VodItem } from '@shared/types'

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

/** A film TMDB knows (board "Film 5 · Bento"): the picture and its side column, then the cards every title has. */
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
  const [openPicture, setOpenPicture] = useState<TitlePicture | null>(null)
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

  const director = detail.directors.find((person) => person.job === 'Director') ?? null
  const still = detail.secondBackdrop ? backdrop(detail.secondBackdrop, 'w780') : poster(detail.poster, 'w780')
  /* The poster stands in for a picture the film lacks: on the stage, or alone beside it. */
  const isPosterOnPage = !detail.backdrop || (!detail.secondBackdrop && !detail.trailerKey)
  /* A main process from before the gallery sends none: an update reloads this window first. */
  const gallery = detail.gallery ?? []
  const unseen = notOnPage(gallery, [detail.backdrop, detail.secondBackdrop, isPosterOnPage ? detail.poster : null])
  const tiles = galleryTiles(unseen)
  const has: Record<SideCard, boolean> = {
    trailer: Boolean(detail.trailerKey),
    still: still !== null,
    /* Which of the series' films to show is known with TMDB's lists; until then its place is kept. */
    series: related.isLoading ? detail.collection !== null : related.seriesFilm !== null,
    versions: versions.length > 1 && copy.chosen !== null,
    gallery: tiles !== null,
    maker: director !== null
  }
  const side = sideColumn(new Set((['trailer', 'still', 'series', 'versions', 'gallery', 'maker'] as const).filter((card) => has[card])))

  const drawSide = (card: SideCard): ReactNode => {
    switch (card) {
      case 'trailer':
        return <TrailerCard title={detail.title} image={backdrop(detail.secondBackdrop ?? detail.backdrop, 'w780') ?? art} onOpen={() => setTrailerOpen(true)} />
      case 'still':
        return still ? <StillCard image={still} /> : null
      case 'series':
        return related.seriesFilm ? <SeriesFilmCard film={related.seriesFilm} onOpen={onOpenItem} /> : null
      case 'versions':
        return copy.chosen ? <VersionList rows={versionRows(versions, versionWords(t))} picked={copy.chosen.id} onPick={copy.pick} /> : null
      case 'gallery':
        return tiles ? <GalleryCard gallery={gallery} tiles={tiles} onOpen={setOpenPicture} /> : null
      case 'maker':
        return director ? <DirectorCard director={director} filmId={detail.id} onOpen={onPerson} /> : null
    }
  }

  const heart = { kind: 'tmdb-movie', id: detail.id, entry: found } as const

  return (
    <>
      <FilmLayout
        side={side}
        drawSide={drawSide}
        stage={
          <BackdropCard
            layout="film"
            onBack={onBack}
            corner={unseen.length > 0 && !side.includes('gallery') ? <GalleryPill onOpen={() => setOpenPicture(gallery[0])} /> : null}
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
        <TitleCards
          kind="movie"
          plot={detail.overview}
          credits={filmCredits(detail, t)}
          detail={detail}
          maker={director}
          related={related}
          facts={catalogue.facts}
          favorites={favorites}
          onOpenTmdb={onOpenItem}
          onOpenVod={onOpenVod}
          onPerson={onPerson}
        />
      </FilmLayout>

      {isTrailerOpen && detail.trailerKey ? (
        <TrailerModal youtubeKey={detail.trailerKey} title={detail.title} onClose={() => setTrailerOpen(false)} />
      ) : null}
      {openPicture ? (
        <GalleryViewer title={detail.title} year={detail.year} gallery={gallery} start={gallery.indexOf(openPicture)} onClose={() => setOpenPicture(null)} />
      ) : null}
    </>
  )
}
