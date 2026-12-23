import { useT } from '@/i18n'
import { Art } from '../Art'
import { PersonPlaceholder } from '../PersonPlaceholder'
import { TitleCard } from './TitleCard'
import { useDirectorFilms } from '@/hooks/useDirectorFilms'
import { poster } from '@/lib/img'
import type { TitleMaker } from '@shared/types'

interface DirectorCardProps {
  director: TitleMaker
  /** The page's own film, which is not one of the others. */
  filmId: number
  onOpen: (person: { id: number; name: string }) => void
}

const OTHER_FILMS = 3

/** "Yönetmen": who made the film and what else they made, for a film with too few pictures for a gallery. */
export function DirectorCard({ director, filmId, onOpen }: DirectorCardProps): React.JSX.Element {
  const t = useT()
  /* The same request as the page's row of their films, answered once for both. */
  const films = (useDirectorFilms(director.id).data ?? []).filter((film) => film.id !== filmId).slice(0, OTHER_FILMS)
  return (
    <TitleCard title={t('title.credit.director')} className="is-gallery">
      <button type="button" onClick={() => onOpen(director)} className="title-director group/director">
        <span className="gallery-tile is-poster">
          <Art src={poster(director.profile, 'w342')} alt="" shape="fill" flat fallback={<PersonPlaceholder />} />
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-[calc(var(--u)*21.33)]">
          <span className="title-director-name">{director.name}</span>
          {films.length > 0 ? (
            <span className="flex min-w-0 flex-col gap-1">
              <span className="text-12 font-medium text-tx3">{t('title.otherFilms')}</span>
              {films.map((film) => (
                <span key={film.id} className="truncate text-14 font-medium text-tx2">
                  {film.title}
                </span>
              ))}
            </span>
          ) : null}
        </span>
      </button>
    </TitleCard>
  )
}
