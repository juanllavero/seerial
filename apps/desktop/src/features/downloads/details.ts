/**
 * The header of the details screens (logo, title, description…) comes from the screen that opens
 * them, as the library grid does with what the server builds. Here it is built from what is kept.
 */
import type { Album, DetailsData, Movie, Series } from '@seerial/domain';

const join = (values: string[] | undefined) => values?.join(', ') ?? '';

export function movieDetails(movie: Movie): DetailsData {
  return {
    title: movie.name,
    year: movie.year,
    genres: join(movie.genres),
    score: movie.score,
    imdbScore: movie.imdbScore,
    description: movie.overview ?? '',
    directedBy: join(movie.directedBy),
    tagline: movie.tagline ?? '',
    coverSrc: movie.coverSrc ?? '',
    logoSrc: movie.logoSrc ?? '',
    backgroundSrc: movie.backgroundSrc ?? '',
  };
}

export function seriesDetails(series: Series): DetailsData {
  return {
    title: series.name,
    year: series.year,
    genres: join(series.genres),
    score: series.score,
    description: series.overview ?? '',
    createdBy: join(series.creator),
    tagline: series.tagline ?? '',
    coverSrc: series.coverSrc ?? '',
    logoSrc: series.logoSrc ?? '',
    backgroundSrc: series.coverSrc ?? '',
  };
}

export function albumDetails(album: Album): DetailsData {
  return {
    title: album.title,
    year: album.year,
    genres: '',
    description: album.description ?? '',
    coverSrc: album.coverSrc ?? '',
  };
}
