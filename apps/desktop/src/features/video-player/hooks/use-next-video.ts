import type { Video } from '@seerial/domain';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useSeriesDetailsFocusStore } from '@/features/details/series/stores/series-details-focus.store';
import { getVideoName, rememberMovieVideo } from '@/shared/utils/movie-videos';
import { useMovieVideos } from './use-movie-videos';
import { useNextEpisode } from './use-next-episode';

/** What follows the video being played: the next episode or the next video of the movie. */
export interface NextVideo {
  video: Video;
  headingKey: 'nextEpisode' | 'nextVideo';
  title: string;
  label: string;
  /** Leaves the details on it, for when the user goes back to them. */
  remember: () => void;
}

export function useNextVideo(video: Video | undefined): NextVideo | null {
  const { t } = useTranslation();
  const nextEpisode = useNextEpisode(video);
  const { movie, videos } = useMovieVideos(video);
  const videoId = video?.id;

  return useMemo(() => {
    if (nextEpisode) {
      const { seriesId, episode } = nextEpisode;
      return {
        video: episode.video,
        headingKey: 'nextEpisode',
        title: episode.name,
        label: `${t('seasonLetter')}${episode.seasonNumber}${t('episodeLetter')}${episode.episodeNumber}`,
        remember: () =>
          useSeriesDetailsFocusStore
            .getState()
            .setPlayedEpisode({ seriesId, seasonId: episode.seasonId, episodeId: episode.id }),
      };
    }

    const index = videos.findIndex((item) => item.id === videoId);
    const next = index === -1 ? undefined : videos[index + 1];
    if (!movie || !next) return null;

    return {
      video: next,
      headingKey: 'nextVideo',
      title: getVideoName(next),
      label: movie.name,
      remember: () => rememberMovieVideo(movie.id, next.id),
    };
  }, [nextEpisode, movie, videos, videoId, t]);
}
