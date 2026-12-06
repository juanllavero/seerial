/**
 * Adds content to the downloads: its metadata and images right away, and its files to the queue.
 */
import { API, apiClient, unwrapApiPayload } from '@seerial/api';
import type {
  Album,
  Library,
  Movie,
  PlayBackInfo,
  PlayList,
  Series,
  Song,
  Video,
} from '@seerial/domain';
import { useServerStore } from '@seerial/stores';
import { getCatalog, useDownloadsStore } from './catalog';
import { downloadImages } from './images';
import { patiently } from './rate-limit';
import { type Catalog, type DownloadEntry, type DownloadQuality, songKey, videoKey } from './types';

async function get<T>(path: string, params?: Record<string, unknown>): Promise<T> {
  const response = await patiently(() => apiClient.get(path, { params, seerialRemote: true }));
  return unwrapApiPayload<T>(response.data);
}

/** Extra information: without it the download still works. */
const optional = <T>(request: Promise<T>) => request.catch(() => undefined);

function session() {
  const { selectedServer, currentUser } = useServerStore.getState();
  if (!selectedServer) throw new Error('No server selected');
  return { serverUrl: selectedServer.url, userId: currentUser?.id };
}

type Records = Partial<
  Pick<
    Catalog,
    | 'movies'
    | 'series'
    | 'albums'
    | 'playlists'
    | 'libraries'
    | 'videos'
    | 'playbackInfo'
    | 'segments'
    | 'lyrics'
  >
>;

/** Collections are not downloaded: their links would lead nowhere. */
const withoutCollection = <T extends object>(record: T): T => ({
  ...record,
  collectionId: undefined,
  videoSrc: undefined,
  musicSrc: undefined,
});

async function commit(records: Records, entries: DownloadEntry[]) {
  const { serverUrl, userId } = session();
  const images = await downloadImages(records, serverUrl, getCatalog().images);

  useDownloadsStore.getState().update((catalog) => {
    const next: Catalog = {
      ...catalog,
      images: { ...catalog.images, ...images },
      lastUserId: userId ?? catalog.lastUserId,
      lastServerUrl: serverUrl,
      entries: { ...catalog.entries },
      watch: { ...catalog.watch },
    };
    for (const [section, values] of Object.entries(records) as Array<[keyof Records, object]>) {
      Object.assign(next, { [section]: { ...catalog[section], ...values } });
    }
    for (const entry of entries) {
      const existing = catalog.entries[entry.key];
      next.entries[entry.key] = existing
        ? {
            ...existing,
            playlistIds: [...new Set([...existing.playlistIds, ...entry.playlistIds])],
            inAlbum: existing.inAlbum || entry.inAlbum,
            // A failed one is tried again
            ...(existing.status === 'error' && { status: 'queued', error: undefined }),
          }
        : entry;
    }
    // The progress the server has now, to resume from it without connection
    if (userId) {
      const watch = { ...next.watch[userId] };
      for (const video of Object.values(records.videos ?? {})) {
        const item = video.watchLists?.find((entry) => entry.userId === userId);
        if (item && !watch[video.id]?.dirty) {
          watch[video.id] = {
            timeWatched: item.timeWatched,
            watched: item.watched,
            dirty: false,
            updatedAt: Date.now(),
          };
        }
      }
      next.watch[userId] = watch;
    }
    return next;
  });
}

const newEntry = (
  key: string,
  entry: Pick<DownloadEntry, 'kind' | 'id' | 'title' | 'quality'> & Partial<DownloadEntry>,
): DownloadEntry => ({
  key,
  serverUrl: session().serverUrl,
  status: 'queued',
  progress: 0,
  size: 0,
  playlistIds: [],
  addedAt: Date.now(),
  ...entry,
});

async function videoRecords(videoIds: string[]) {
  const videos: Record<string, Video> = {};
  const playbackInfo: Record<string, PlayBackInfo> = {};
  const segments: Record<string, unknown> = {};
  for (const id of videoIds) {
    videos[id] = await get<Video>(API.videos.get(id));
    const info = await optional(get<PlayBackInfo>(API.videos.getPlaybackInfo(id)));
    if (info) playbackInfo[id] = info;
    segments[id] = await optional(get(API.videos.segments(id)));
  }
  return { videos, playbackInfo, segments };
}

async function libraryRecord(id: string | null | undefined): Promise<Record<string, Library>> {
  if (!id) return {};
  const library = await optional(get<Library>(API.libraries.getById(id)));
  return library ? { [id]: library } : {};
}

export async function addMovie(movieId: string, videoId: string, quality: DownloadQuality) {
  const movie = await get<Movie>(API.movies.get(movieId));
  const records = await videoRecords([videoId]);
  await commit(
    {
      ...records,
      movies: { [movieId]: withoutCollection(movie) },
      libraries: await libraryRecord(movie.libraryId),
    },
    [
      newEntry(videoKey(videoId), {
        kind: 'movie',
        id: videoId,
        title: movie.name,
        quality,
        movieId,
      }),
    ],
  );
}

/** Which episodes of a series: one, those of a season, or all of them. */
export interface EpisodeScope {
  episodeId?: string;
  seasonId?: string;
}

export function episodesOf(series: Series, { episodeId, seasonId }: EpisodeScope) {
  return (series.seasons ?? [])
    .filter((season) => !seasonId || season.id === seasonId)
    .flatMap((season) => (season.episodes ?? []).map((episode) => ({ season, episode })))
    .filter(({ episode }) => !!episode.video?.id && (!episodeId || episode.id === episodeId));
}

export async function addEpisodes(seriesId: string, scope: EpisodeScope, quality: DownloadQuality) {
  const series = await get<Series>(API.series.get(seriesId), { include: 'all' });
  const chosen = episodesOf(series, scope);
  const records = await videoRecords(chosen.map(({ episode }) => episode.video.id));

  // The metadata of the whole series, but images only for what is (or was) downloaded
  const previous = getCatalog().series[seriesId];
  const wanted = new Set([
    ...chosen.map(({ episode }) => episode.id),
    ...(previous?.seasons ?? []).flatMap((season) => season.episodes.map((item) => item.id)),
  ]);
  const record: Series = {
    ...withoutCollection(series),
    seasons: (series.seasons ?? [])
      .map((season) => ({
        ...season,
        videoSrc: '',
        musicSrc: '',
        episodes: (season.episodes ?? []).filter((episode) => wanted.has(episode.id)),
      }))
      .filter((season) => season.episodes.length > 0),
  };

  await commit(
    {
      ...records,
      series: { [seriesId]: record },
      libraries: await libraryRecord(series.libraryId),
    },
    chosen.map(({ season, episode }) =>
      newEntry(videoKey(episode.video.id), {
        kind: 'episode',
        id: episode.video.id,
        title: `${series.name} · ${season.seasonNumber}x${episode.episodeNumber} ${episode.name}`,
        quality,
        seriesId,
        seasonId: season.id,
        episodeId: episode.id,
      }),
    ),
  );
}

async function lyricsOf(songs: Song[]) {
  const lyrics: Record<string, unknown> = {};
  for (const song of songs) {
    if (!song.id) continue;
    const found = await optional(get(API.songs.lyrics(song.id)));
    if (found) lyrics[song.id] = found;
  }
  return lyrics;
}

const songEntry = (song: Song, extra: Partial<DownloadEntry>) =>
  newEntry(songKey(song.id as string), {
    kind: 'song',
    id: song.id as string,
    title: song.title,
    quality: 'original',
    ...extra,
  });

/** The whole album, or only one of its songs. */
export async function addAlbum(albumId: string, songId?: string) {
  const album = await get<Album>(API.albums.get(albumId));
  const songs = (album.songs ?? []).filter((song) => song.id && (!songId || song.id === songId));
  await commit(
    {
      albums: { [albumId]: withoutCollection(album) },
      lyrics: await lyricsOf(songs),
      libraries: await libraryRecord(album.libraryId),
    },
    songs.map((song) => songEntry(song, { albumId, inAlbum: true })),
  );
}

/** The whole playlist, or only one of its songs. */
export async function addPlaylist(playlistId: string, songId?: string) {
  const playlist = await get<PlayList>(API.playlists.getById(playlistId));
  const songs = (playlist.songs ?? []).filter((song) => song.id && (!songId || song.id === songId));
  await commit(
    {
      playlists: { [playlistId]: playlist },
      lyrics: await lyricsOf(songs),
      libraries: await libraryRecord(playlist.libraryId),
    },
    songs.map((song) => songEntry(song, { playlistIds: [playlistId] })),
  );
}
