import { useEffect, useState } from 'react'
import { useT } from '@/i18n'
import { BackdropCard } from '@/components/title/BackdropCard'
import { FilmActions } from '@/components/title/FilmActions'
import { FilmLayout } from '@/components/title/FilmLayout'
import { FilmSkeleton } from '@/components/title/FilmSkeleton'
import { VersionList } from '@/components/title/VersionList'
import type { Favorites } from '@/hooks/useFavorites'
import { useFilmCopy } from '@/hooks/useFilmCopy'
import { useFinished } from '@/hooks/useFinished'
import { useProviderMovie } from '@/hooks/useProviderMovie'
import { useTitleGroups } from '@/hooks/useTitleGroups'
import { useWatchedMark } from '@/hooks/useWatchedMark'
import { filmGrid } from '@/lib/filmGrid'
import { score } from '@/lib/fmt'
import { shareText } from '@/lib/shareText'
import { versionRows, versionWords } from '@/lib/versions'
import { splitTitleYear } from '@shared/title'
import type { Progress, TmdbItem, VodItem } from '@shared/types'

interface ProviderMoviePageProps {
  item: VodItem
  progress: Progress[]
  /** Plays the copy of the film that is picked on the page. */
  onPlay: (film: VodItem) => void
  favorites: Favorites
  /** The provider's films, for another copy of this film TMDB knows by its name when it does not know this one's. */
  catalogue: VodItem[]
  /** Hands the page over to the TMDB detail as soon as the title is recognised; this entry stays the one played. */
  onResolved: (tmdb: TmdbItem, entry: VodItem) => void
  /** The film was marked watched or unmarked. */
  onHistoryChange: () => void
  onBack: (() => void) | null
}

/**
 * A film in the provider catalogue, shown only while TMDB is being asked about it and afterwards only if TMDB does not
 * know it. Once it does, the view is handed to the TMDB detail page, which is the one worth reading; until then this
 * one is already its skeleton. A miss leaves this page in place, since the provider is what actually plays.
 */
export function ProviderMoviePage({
  item,
  progress,
  onPlay,
  favorites,
  catalogue,
  onResolved,
  onHistoryChange,
  onBack
}: ProviderMoviePageProps): React.JSX.Element {
  const t = useT()
  const [marks, setMarks] = useState(0)
  const view = useProviderMovie(item, catalogue)
  const tmdb = view.data

  /* An effect, not a render-time call: handing over is a navigation. */
  useEffect(() => {
    if (tmdb) onResolved(tmdb, item)
  }, [tmdb, item, onResolved])

  const versions = useTitleGroups().copies(item)
  const copy = useFilmCopy(versions, item, progress)
  const finished = useFinished(progress, marks)
  const watched = useWatchedMark({
    versions,
    chosen: copy.chosen,
    finished,
    image: item.cover,
    runtime: null,
    onChange: () => {
      setMarks((count) => count + 1)
      onHistoryChange()
    }
  })

  if (view.loading || tmdb) return <FilmSkeleton entry={item} progress={progress} onPlay={onPlay} onBack={onBack} />

  const { title, year } = splitTitleYear(item.name)
  /* An adult title is never sent to TMDB, so nothing can be said about TMDB knowing it. */
  const isUnknown = !view.error && !item.adult

  return (
    <FilmLayout
      grid={filmGrid(new Set(versions.length > 1 ? ['versions'] : []))}
      drawCard={({ card }) =>
        card === 'versions' && copy.chosen ? <VersionList rows={versionRows(versions, versionWords(t))} picked={copy.chosen.id} onPick={copy.pick} /> : null
      }
      stage={
        <BackdropCard
          layout="film"
          onBack={onBack}
          head={{
            title,
            logo: null,
            backdrop: null,
            poster: item.cover,
            toneName: item.name,
            rating: item.rating ? score(item.rating, t) : null,
            facts: [year ? String(year) : null]
          }}
          actions={
            <FilmActions
              copy={copy}
              onPlay={onPlay}
              heart={{
                isSaved: favorites.has(item),
                onToggle: () => favorites.toggle({ kind: 'vod', id: item.id, title: item.name, image: item.cover })
              }}
              watched={watched}
              reminder={{ item, title, image: item.cover }}
              share={shareText(title, year ? String(year) : null, null)}
            />
          }
          note={isUnknown ? <p className="max-w-[calc(var(--u)*760)] text-14 font-medium text-tx2">{t('provider.unknownTitle')}</p> : null}
        />
      }
    />
  )
}
