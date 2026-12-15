import { useGetMovie } from '@seerial/api';
import type { Movie, Video } from '@seerial/domain';
import { useMemo } from 'react';
import { sortMovieVideos } from '@/shared/utils/movie-videos';

/** The movie of `video` and its videos in order (none for episodes, extras and loose files). */
export function useMovieVideos(video: Video | undefined): {
  movie: Movie | undefined;
  videos: Video[];
} {
  const movieId = video?.movieId ?? '';
  const { data } = useGetMovie<Movie>(movieId, { enabled: !!movieId });
  const movie = movieId ? data : undefined;
  const videos = useMemo(() => sortMovieVideos(movie?.videos ?? []), [movie]);

  return { movie, videos };
}
