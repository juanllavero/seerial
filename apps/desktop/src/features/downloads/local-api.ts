/**
 * Answers the requests of the screens from what is downloaded, with the shapes of the server, so
 * the same screens work without connection and show only what is on the device.
 */
import type {
  Album,
  Movie,
  PlayList,
  Season,
  Series,
  Song,
  Video,
  WatchList,
} from '@seerial/domain';
import { type Catalog, type LocalWatch, songKey, videoKey } from './types';

export interface LocalUser {
  /** Whose progress is read and written */
  userId: string | undefined;
  /** Id the screens compare with: undefined without a session */
  sessionUserId: string | undefined;
}

export interface LocalAnswer {
  data: unknown;
  /** Progress to save */
  watch?: Array<{ videoId: string; timeWatched: number; watched: boolean }>;
  /** Track choice to save */
  tracks?: { videoId: string; selectedAudioTrack?: number; selectedSubtitleTrack?: number };
}

const isDone = (catalog: Catalog, key: string) => catalog.entries[key]?.status === 'done';

export function withWatch(catalog: Catalog, video: Video, user: LocalUser): Video {
  const local = user.userId ? catalog.watch[user.userId]?.[video.id] : undefined;
  const others = (video.watchLists ?? []).filter(
    (item) => item.userId !== user.userId && item.userId !== user.sessionUserId,
  );
  if (!local) return { ...video, watchLists: others };

  const entry = (userId: string | undefined) =>
    ({
      id: `local-${video.id}`,
      userId,
      videoId: video.id,
      timeWatched: local.timeWatched,
      watched: local.watched,
      lastWatched: new Date(local.updatedAt).toISOString(),
    }) as WatchList;
  const own = [entry(user.userId)];
  if (user.sessionUserId !== user.userId) own.push(entry(user.sessionUserId));
  return { ...video, watchLists: [...others, ...own] };
}

function movie(catalog: Catalog, id: string, user: LocalUser): Movie | null {
  const record = catalog.movies[id];
  if (!record) return null;
  const videos = (record.videos ?? [])
    .filter((video) => isDone(catalog, videoKey(video.id)))
    .map((video) => withWatch(catalog, catalog.videos[video.id] ?? video, user));
  return videos.length ? { ...record, videos } : null;
}

export function localSeries(catalog: Catalog, id: string, user: LocalUser): Series | null {
  const record = catalog.series[id];
  if (!record) return null;
  const seasons = (record.seasons ?? [])
    .map((season) => ({
      ...season,
      episodes: (season.episodes ?? [])
        .filter((episode) => episode.video && isDone(catalog, videoKey(episode.video.id)))
        .map((episode) => ({
          ...episode,
          video: withWatch(catalog, catalog.videos[episode.video.id] ?? episode.video, user),
        })),
    }))
    .filter((season) => season.episodes.length > 0);
  return seasons.length ? { ...record, seasons } : null;
}

/** Only the main file of a song is downloaded: no other versions of it. */
const downloadedSongs = (catalog: Catalog, songs: Song[] | undefined) =>
  (songs ?? [])
    .filter((song) => song.id && isDone(catalog, songKey(song.id)))
    .map((song) => ({
      ...song,
      atmosFileSrc: undefined,
      instrumentalFileSrc: undefined,
      vocalsFileSrc: undefined,
    }));

export function localAlbum(catalog: Catalog, id: string): Album | null {
  const record = catalog.albums[id];
  const songs = downloadedSongs(catalog, record?.songs);
  return record && songs.length ? { ...record, songs } : null;
}

export function localPlaylist(catalog: Catalog, id: string): PlayList | null {
  const record = catalog.playlists[id];
  const songs = downloadedSongs(catalog, record?.songs);
  return record && songs.length ? { ...record, songs } : null;
}

function allSeasons(catalog: Catalog, user: LocalUser): Season[] {
  return Object.keys(catalog.series).flatMap((id) => localSeries(catalog, id, user)?.seasons ?? []);
}

/** Videos affected when a movie, series, season or episode is marked. */
function videosOf(catalog: Catalog, kind: string, id: string, user: LocalUser): string[] {
  if (kind === 'videos') return [id];
  if (kind === 'movies') return (movie(catalog, id, user)?.videos ?? []).map((video) => video.id);
  const seasons =
    kind === 'series' ? (localSeries(catalog, id, user)?.seasons ?? []) : allSeasons(catalog, user);
  const episodes = seasons
    .filter((season) => kind !== 'seasons' || season.id === id)
    .flatMap((season) => season.episodes);
  return episodes
    .filter((episode) => kind !== 'episodes' || episode.id === id)
    .map((episode) => episode.video.id);
}

type Body = Record<string, unknown> | undefined;

function write(catalog: Catalog, user: LocalUser, path: string, body: Body): LocalAnswer | null {
  if (path === '/watch-lists/watch-state') {
    return {
      data: null,
      watch: [
        {
          videoId: String(body?.videoId),
          timeWatched: Number(body?.timeWatched) || 0,
          watched: !!body?.watched,
        },
      ],
    };
  }

  const marked = /^\/(videos|movies|series|seasons|episodes)\/([^/]+)\/watch-state$/.exec(path);
  if (marked) {
    const watched = !!(body?.watched ?? body?.state);
    return {
      data: null,
      watch: videosOf(catalog, marked[1], marked[2], user).map((videoId) => ({
        videoId,
        timeWatched: 0,
        watched,
      })),
    };
  }

  const tracks = /^\/videos\/([^/]+)\/track-selection$/.exec(path);
  if (tracks) {
    return {
      data: null,
      tracks: {
        videoId: tracks[1],
        selectedAudioTrack: body?.selectedAudioTrack as number | undefined,
        selectedSubtitleTrack: body?.selectedSubtitleTrack as number | undefined,
      },
    };
  }

  // Theme videos and songs of the details are not downloaded (they are asked by content id)
  const isStreamUrl = path === '/video-streaming/passthrough-url' || path === '/songs/stream-url';
  if (isStreamUrl && body?.localId) {
    return { data: null };
  }
  return null;
}

function read(catalog: Catalog, user: LocalUser, path: string): LocalAnswer | null {
  const [, section, id, extra] = path.split('/');
  if (section === 'movies' && id && !extra) return { data: movie(catalog, id, user) };
  if (section === 'series' && id && !extra) return { data: localSeries(catalog, id, user) };
  if (section === 'seasons' && id) {
    return { data: allSeasons(catalog, user).find((season) => season.id === id) ?? null };
  }
  if (section === 'episodes' && id) {
    const episode = allSeasons(catalog, user)
      .flatMap((season) => season.episodes)
      .find((item) => item.id === id);
    return { data: episode ?? null };
  }
  if (section === 'videos' && id === 'playback-info') {
    return { data: catalog.playbackInfo[extra] ?? null };
  }
  if (section === 'videos' && id && extra === 'segments') {
    return { data: catalog.segments[id] ?? null };
  }
  if (section === 'videos' && id && !extra) {
    const video = catalog.videos[id];
    return { data: video ? withWatch(catalog, video, user) : null };
  }
  if (section === 'albums' && id) return { data: localAlbum(catalog, id) };
  if (section === 'playlists' && id) return { data: localPlaylist(catalog, id) };
  if (section === 'libraries') {
    return { data: id && !extra ? (catalog.libraries[id] ?? null) : [] };
  }
  // Unknown lyrics (a song that is not downloaded) are left to the server
  if (section === 'songs' && extra === 'lyrics' && catalog.lyrics[id]) {
    return { data: catalog.lyrics[id] };
  }
  return null;
}

/** null when the downloads have nothing to say about the request. */
export function resolveLocal(
  catalog: Catalog,
  user: LocalUser,
  method: string,
  path: string,
  body?: Body,
): LocalAnswer | null {
  const route = path.split('?')[0].replace(/\/$/, '');
  return method === 'GET' ? read(catalog, user, route) : write(catalog, user, route, body);
}

export function applyWatch(
  catalog: Catalog,
  userId: string,
  changes: NonNullable<LocalAnswer['watch']>,
  dirty: boolean,
  now = Date.now(),
): Catalog {
  const own: Record<string, LocalWatch> = { ...catalog.watch[userId] };
  for (const { videoId, timeWatched, watched } of changes) {
    if (!catalog.videos[videoId]) continue;
    own[videoId] = { timeWatched, watched, dirty, updatedAt: now };
  }
  return { ...catalog, watch: { ...catalog.watch, [userId]: own } };
}
