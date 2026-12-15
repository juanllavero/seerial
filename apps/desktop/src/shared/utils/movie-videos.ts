import type { Video } from '@seerial/domain';

/** Last video focused or played of each movie, to come back to it in its details. */
const lastVideoByMovie = new Map<string, string>();

export const rememberMovieVideo = (movieId: string, videoId: string): void => {
  lastVideoByMovie.set(movieId, videoId);
};

export const getRememberedMovieVideo = (movieId: string): string | undefined =>
  lastVideoByMovie.get(movieId);

/** Its title or, as the videos of a movie are scanned without one, the name of its file. */
export function getVideoName(video: Video): string {
  if (video.title?.trim()) return video.title;
  const fileName = video.fileSrc?.split(/[/\\]/).at(-1) ?? '';
  return fileName.replace(/\.[^.]+$/, '');
}

/** The order in which the videos of a movie are listed and played. */
export function sortMovieVideos(videos: Video[]): Video[] {
  return videos.toSorted(
    (a, b) =>
      getVideoName(a).localeCompare(getVideoName(b), undefined, { numeric: true }) ||
      a.id.localeCompare(b.id),
  );
}
