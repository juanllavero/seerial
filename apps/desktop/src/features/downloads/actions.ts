/** Entries of the "more options" menus. */
import type { Album, Episode, Movie, PlayList, Season, Series, Song, Video } from '@seerial/domain';
import i18next from 'i18next';
import { NavigationFocusKeys } from '@/shared/navigation/constants';
import { getCatalog } from './catalog';
import { addAlbum, addEpisodes, addMovie, addPlaylist, episodesOf } from './collect';
import { useConnectivityStore } from './connectivity-store';
import { askQuality, reportDownloadError } from './dialog-store';
import { processQueue, removeDownloads } from './queue';
import { songKey, videoKey } from './types';

export interface DownloadAction {
  label: string;
  run: () => void;
}

const t = (key: string) => i18next.t(key);
const offline = () => useConnectivityStore.getState().offline;
const has = (key: string) => !!getCatalog().entries[key];

/** "Download" while something is missing, "Remove" once any of it was asked for. */
function actions(
  keys: string[],
  downloadLabel: string,
  removeLabel: string,
  download: () => void,
): DownloadAction[] {
  const result: DownloadAction[] = [];
  // Not asked for yet, or failed
  const missing = keys.some((key) => (getCatalog().entries[key]?.status ?? 'error') === 'error');
  const existing = keys.filter(has);
  if (missing && !offline()) result.push({ label: t(downloadLabel), run: download });
  if (existing.length) {
    result.push({
      label: t(removeLabel),
      run: () => void removeDownloads(existing).catch(console.error),
    });
  }
  return result;
}

export function movieActions(movie: Movie | undefined, video: Video | null | undefined) {
  if (!movie || !video) return [];
  return actions([videoKey(video.id)], 'downloadMovie', 'removeDownload', () =>
    askQuality({
      title: movie.name,
      videoIds: [video.id],
      focusKey: NavigationFocusKeys.details.optionsButton,
      start: (quality) => addMovie(movie.id, video.id, quality),
    }),
  );
}

export function seriesActions(
  series: Series | undefined,
  season: Season | undefined,
  episode: Episode | undefined,
) {
  if (!series) return [];
  const scope = (
    episodeScope: { seasonId?: string; episodeId?: string },
    downloadLabel: string,
    removeLabel: string,
    title: string,
  ) => {
    const ids = episodesOf(series, episodeScope).map((item) => item.episode.video.id);
    if (!ids.length) return [];
    return actions(ids.map(videoKey), downloadLabel, removeLabel, () =>
      askQuality({
        title,
        videoIds: ids,
        focusKey: NavigationFocusKeys.details.optionsButton,
        start: (quality) => addEpisodes(series.id, episodeScope, quality),
      }),
    );
  };

  return [
    ...(episode
      ? scope({ episodeId: episode.id }, 'downloadEpisode', 'removeEpisodeDownload', episode.name)
      : []),
    ...(season
      ? scope({ seasonId: season.id }, 'downloadSeason', 'removeSeasonDownload', series.name)
      : []),
    ...scope({}, 'downloadSeries', 'removeSeriesDownload', series.name),
  ];
}

const start = (add: () => Promise<void>) => () => {
  add()
    .then(() => processQueue())
    .catch(reportDownloadError);
};

export function songActions(song: Song, source: { albumId?: string; playlistId?: string }) {
  if (!song.id) return [];
  const songId = song.id;
  return actions(
    [songKey(songId)],
    'downloadSong',
    'removeDownload',
    start(() =>
      source.playlistId
        ? addPlaylist(source.playlistId, songId)
        : addAlbum(source.albumId ?? song.albumId ?? '', songId),
    ),
  );
}

export function albumActions(album: Album | PlayList, isPlaylist: boolean) {
  const keys = (album.songs ?? []).flatMap((song) => (song.id ? [songKey(song.id)] : []));
  if (!keys.length) return [];
  return actions(
    keys,
    isPlaylist ? 'downloadPlaylist' : 'downloadAlbum',
    'removeDownload',
    start(() => (isPlaylist ? addPlaylist(album.id) : addAlbum(album.id))),
  );
}
