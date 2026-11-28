import { useGetMovie } from '@seerial/api';
import { type DetailsData, type LibraryType, LibraryTypes, type Movie } from '@seerial/domain';
import { memo } from 'react';
import { useLocation, useParams } from 'react-router';
import { MovieDetails } from '@/features/details';

function MovieDetailsPage() {
  const { movieId } = useParams();
  const { state } = useLocation();
  const cachedDetails: DetailsData | undefined = state?.cachedDetails;
  // Entry points that do not know them (continue watching, search…) fall back to the item itself
  const libraryType = (state?.libraryType as LibraryType | undefined) ?? LibraryTypes.MOVIES;

  const { data: movie, isLoading } = useGetMovie<Movie>(movieId ?? '', {
    enabled: !!movieId,
  });

  const collectionId: string | undefined = state?.collectionId ?? movie?.collectionId ?? undefined;

  return (
    <MovieDetails
      movie={movie}
      isLoading={isLoading}
      details={cachedDetails}
      collectionId={collectionId}
      libraryType={libraryType}
    />
  );
}

export default memo(MovieDetailsPage);
