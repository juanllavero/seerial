import { useGetEpisode, useGetSeason, useGetSeries } from '@seerial/api';
import type { Episode, Season, Series, Video } from '@seerial/domain';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useSeriesDetailsFocusStore } from '@/features/details/series/stores/series-details-focus.store';
import { getVideoName, rememberMovieVideo } from '@/shared/utils/movie-videos';
import { useMovieVideos } from './use-movie-videos';

const SPECIALS_SEASON_NUMBER = 0;

const byEpisodeNumber = (a: Episode, b: Episode) => a.episodeNumber - b.episodeNumber;

/** A video of the queue: what the player offers to play before or after the current one. */
export interface QueueEntry {
  video: Video;
  title: string;
  label: string;
  /** Leaves the details on it, for when the user goes back to them. */
  remember: () => void;
}

export interface VideoQueue {
  kind: 'episode' | 'movie';
  entries: QueueEntry[];
  /** Position of the video being played in `entries` (-1 when it is not there). */
  index: number;
}

export const EMPTY_QUEUE: VideoQueue = { kind: 'movie', entries: [], index: -1 };

/**
 * The episodes played one after the other from `episodeId`: all the episodes of the regular
 * seasons, or the specials alone when it is one of them (specials never lead to a regular season
 * and the other way round).
 */
export function listEpisodeQueue(series: Series | undefined, episodeId: string): Episode[] {
  const seasons = series?.seasons?.toSorted((a, b) => a.seasonNumber - b.seasonNumber) ?? [];
  const current = seasons.find((season) =>
    season.episodes.some((episode) => episode.id === episodeId),
  );
  if (!current) return [];

  const isSpecials = current.seasonNumber === SPECIALS_SEASON_NUMBER;
  return seasons
    .filter((season) => (season.seasonNumber === SPECIALS_SEASON_NUMBER) === isSpecials)
    .flatMap((season) =>
      season.episodes.filter((episode) => !!episode.video?.id).toSorted(byEpisodeNumber),
    );
}

/** The videos queued around `video`: the episodes of its series or the videos of its movie. */
export function useVideoQueue(video: Video | undefined): VideoQueue {
  const { t } = useTranslation();
  const episodeId = video?.episodeId ?? '';
  const videoId = video?.id;

  const { data: episode } = useGetEpisode<Episode>(episodeId, { enabled: !!episodeId });
  const seasonId = episode?.seasonId ?? '';
  const { data: season } = useGetSeason<Season>(seasonId, 'none', { enabled: !!seasonId });
  const seriesId = season?.seriesId ?? '';
  // Same query as the details page, so it usually comes from the cache
  const { data: series } = useGetSeries<Series>(seriesId, {
    enabled: !!seriesId,
    params: { include: 'all' },
  });
  const { movie, videos } = useMovieVideos(video);

  return useMemo(() => {
    if (episodeId) {
      if (!series) return EMPTY_QUEUE;
      const entries = listEpisodeQueue(series, episodeId).map(
        (item): QueueEntry => ({
          video: item.video,
          title: item.name,
          label: `${t('seasonLetter')}${item.seasonNumber}${t('episodeLetter')}${item.episodeNumber}`,
          remember: () =>
            useSeriesDetailsFocusStore
              .getState()
              .setPlayedEpisode({
                seriesId: series.id,
                seasonId: item.seasonId,
                episodeId: item.id,
              }),
        }),
      );
      return {
        kind: 'episode',
        entries,
        index: entries.findIndex((entry) => entry.video.id === videoId),
      };
    }

    if (!movie) return EMPTY_QUEUE;
    const entries = videos.map(
      (item): QueueEntry => ({
        video: item,
        title: getVideoName(item),
        label: movie.name,
        remember: () => rememberMovieVideo(movie.id, item.id),
      }),
    );
    return {
      kind: 'movie',
      entries,
      index: entries.findIndex((entry) => entry.video.id === videoId),
    };
  }, [episodeId, series, movie, videos, videoId, t]);
}
