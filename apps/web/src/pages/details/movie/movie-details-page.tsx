import { API, useGet, useSetMovieWatchState } from '@seerial/api';
import { formatTimeForView, type Movie } from '@seerial/domain';
import { useIsAdmin } from '@seerial/hooks';
import { useDataStore, useServerStore } from '@seerial/stores';
import { t } from 'i18next';
import { Info, Pencil, ScanSearch } from 'lucide-react';
import { useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { shallow } from 'zustand/shallow';
import { useDialogStore } from '@/features/management';
import {
  CastList,
  MovieContent,
  MovieMyListButton as MyListButton,
} from '@/features/media-details';
import { useSettingsStore } from '@/features/settings';
import { useIsMobile } from '@/shared/hooks/use-mobile';
import { useBackgroundMedia } from '@/shared/layout/backgrounds/background-media-store';
import ExpandableText from '@/shared/ui/expandable-text';
import FlexBox from '@/shared/ui/flex-box';
import { MarkWatchedIcon, UnmarkWatchedIcon } from '@/shared/ui/icon-library';
import NotFound from '@/shared/ui/not-found';
import { Skeleton } from '@/shared/ui/skeleton';
import {
  DetailsAction,
  DetailsColumn,
  DetailsPoster,
  DetailsScore,
  DetailsTitle,
} from '../details-parts';

function MovieInfo({ movie }: { movie?: Movie }) {
  if (!movie) {
    return (
      <FlexBox direction="column" gap={0.5}>
        <Skeleton className="h-8 w-30" />
        <FlexBox gap={1.3} margin="0 0 0.3rem 0">
          <Skeleton className="h-5 w-20" />
          <Skeleton className="h-5 w-20" />
        </FlexBox>
        <Skeleton className="h-5 w-40" />
      </FlexBox>
    );
  }

  return (
    <FlexBox direction="column" gap={0.2}>
      {!!movie.directedBy?.length && (
        <span id="directedBy">{`${t('directedBy')} ${movie.directedBy}`}</span>
      )}
      <FlexBox gap={1.3} margin="0 0 0.3rem 0">
        <span id="date">{new Date(movie.year).getFullYear() || null}</span>
        {movie.videos?.length === 1 && <span>{formatTimeForView(movie.videos[0].runtime)}</span>}
      </FlexBox>
      <span id="genres">{movie.genres?.join(', ') ?? ''}</span>
    </FlexBox>
  );
}

/** The IMDb score when there is one, otherwise the TMDB one */
function MovieScore({ movie }: { movie?: Movie }) {
  const imdb = !!movie && movie.imdbScore > 0;
  return (
    <DetailsScore
      score={movie && (imdb ? movie.imdbScore.toFixed(2) : movie.score.toFixed(2))}
      logo={imdb ? '/img/logos/imdb.png' : '/svg/themoviedb.svg'}
      alt={imdb ? 'IMDB logo' : 'TheMovieDB logo'}
    />
  );
}

function MovieActions({ movie, mutate }: { movie?: Movie; mutate: () => void }) {
  const user = useServerStore((state) => state.currentUser);
  const openDialog = useDialogStore((state) => state.openDialog);
  const isAdmin = useIsAdmin();
  const isMobile = useIsMobile();
  const { mutateAsync: setMovieWatchState } = useSetMovieWatchState<unknown, { watched: boolean }>(
    movie?.id ?? '',
  );
  if (!movie) return null;

  const isWatched = movie.watchLists?.find((list) => list.userId === user?.id)?.watched ?? false;
  const toggleWatched = async () => {
    await setMovieWatchState({ watched: !isWatched });
    mutate();
  };

  return (
    <FlexBox gap={1} wrap="wrap">
      {!isMobile && (
        <>
          <DetailsAction
            title={isWatched ? t('markUnwatched') : t('markWatched')}
            onClick={toggleWatched}
          >
            {isWatched ? <UnmarkWatchedIcon /> : <MarkWatchedIcon />}
          </DetailsAction>
          <MyListButton movieId={movie.id} />
        </>
      )}
      {isAdmin && (
        <>
          <DetailsAction
            title={t('editButton')}
            onClick={() => openDialog('movie', { id: movie.id })}
          >
            <Pencil />
          </DetailsAction>
          <DetailsAction
            title={t('correctIdentification')}
            onClick={() => openDialog('identification', { movieId: movie.id })}
          >
            <ScanSearch />
          </DetailsAction>
          <DetailsAction
            title={t('mediaInfo')}
            onClick={() => openDialog('mediaInfo', { movieId: movie.id })}
          >
            <Info />
          </DetailsAction>
        </>
      )}
    </FlexBox>
  );
}

function MovieDetailsPage() {
  const { movieId } = useParams();
  const { setCurrentBackground, currentBackground } = useDataStore(
    (state) => ({
      setCurrentBackground: state.setCurrentBackground,
      currentBackground: state.currentBackground,
    }),
    shallow,
  );
  const clientSettings = useSettingsStore((state) => state.clientSettings);

  // Get movie data
  const { data, isLoading, error, mutate } = useGet<Movie>(API.movies.get(movieId ?? ''));
  const movie = isLoading ? undefined : (data ?? undefined);

  const isMobile = useIsMobile();
  useBackgroundMedia(data?.id);

  // Set background image src
  useEffect(() => {
    if (data && data.backgroundSrc !== currentBackground) {
      setCurrentBackground(data.backgroundSrc);
    }
  }, [data, setCurrentBackground, currentBackground]);

  if (error) {
    return <NotFound />;
  }

  return (
    <FlexBox
      className="details-container"
      direction="column"
      wrap="nowrap"
      padding={isMobile ? '3rem 0' : '2rem 3rem 5rem 3rem'}
      height={'100%'}
    >
      <FlexBox justify="start" align="start" gap={4}>
        {!isMobile && (
          <DetailsPoster item={movie} show={(clientSettings.showPosters as boolean) ?? true} />
        )}

        <DetailsColumn>
          <DetailsTitle item={movie} />
          <MovieInfo movie={movie} />
          <MovieScore movie={movie} />
          <MovieActions movie={movie} mutate={mutate} />
          <FlexBox>
            <span className="max-w-300">
              {movie ? (
                <ExpandableText text={movie.overview} />
              ) : (
                <Skeleton className="h-30 w-90" />
              )}
            </span>
          </FlexBox>
        </DetailsColumn>
      </FlexBox>

      {movie ? (
        <>
          <MovieContent movie={movie} />
          <CastList cast={movie.cast ?? []} />
        </>
      ) : (
        <Skeleton className="mt-10 h-50 w-200" />
      )}
    </FlexBox>
  );
}

export default MovieDetailsPage;
