import type {
  CreatePlaylistRequest,
  MusicAlbumDetail,
  MusicAlbumSummary,
  MusicArtistDetail,
  MusicArtistSummary,
  MusicDownloadJob,
  MusicDownloadRequest,
  MusicPage,
  MusicPlaylistDetail,
  MusicPlaylistSummary,
  MusicStreamDescriptor,
  MusicStreamRequest,
  MusicTrack,
  PlayEventInput,
  RecentlyPlayedItem,
  UpdatePlaylistRequest,
} from '@seerial/domain';
import { useInfiniteQuery } from '@tanstack/react-query';
import { api } from '../client';
import { API } from '../endpoints';
import { type ApiQueryResult, type QueryHookOptions, useApiQuery } from './common';

/** Query keys of the music library, to invalidate them together */
export const musicLibraryKeys = {
  all: ['music'] as const,
  albums: () => ['music', 'albums'] as const,
  album: (id: string) => ['music', 'album', id] as const,
  artists: () => ['music', 'artists'] as const,
  artist: (id: string) => ['music', 'artist', id] as const,
  songs: () => ['music', 'songs'] as const,
  playlists: () => ['music', 'playlists'] as const,
  playlist: (id: string) => ['music', 'playlist', id] as const,
  recentlyAdded: () => ['music', 'recentlyAdded'] as const,
  recentlyPlayed: () => ['music', 'recentlyPlayed'] as const,
  downloads: () => ['music', 'downloads'] as const,
};

export const useMusicRecentlyAdded = (
  options?: QueryHookOptions<MusicAlbumSummary[]>,
): ApiQueryResult<MusicAlbumSummary[]> =>
  useApiQuery(musicLibraryKeys.recentlyAdded(), API.music.recentlyAdded, {
    queryKey: musicLibraryKeys.recentlyAdded(),
    params: { limit: 20 },
    ...options,
  });

export const useMusicRecentlyPlayed = (
  options?: QueryHookOptions<RecentlyPlayedItem[]>,
): ApiQueryResult<RecentlyPlayedItem[]> =>
  useApiQuery(musicLibraryKeys.recentlyPlayed(), API.music.recentlyPlayed, {
    queryKey: musicLibraryKeys.recentlyPlayed(),
    params: { limit: 20 },
    ...options,
  });

/** Jobs adding catalog tracks to the library (polled while some are active) */
export const useMusicDownloadJobs = (
  options?: QueryHookOptions<MusicDownloadJob[]>,
): ApiQueryResult<MusicDownloadJob[]> =>
  useApiQuery(musicLibraryKeys.downloads(), API.music.downloads, {
    queryKey: musicLibraryKeys.downloads(),
    refetchInterval: (query) =>
      (query.state.data ?? []).some((job) => job.state !== 'done' && job.state !== 'failed')
        ? 3000
        : false,
    ...options,
  });

export const musicLibraryApi = {
  createPlaylist: (request: CreatePlaylistRequest) =>
    api.post<MusicPlaylistSummary, CreatePlaylistRequest>(API.music.playlists, request),
  updatePlaylist: (id: string, request: UpdatePlaylistRequest) =>
    api.patch<null, UpdatePlaylistRequest>(API.music.playlist(id), request),
  deletePlaylist: (id: string) => api.delete<null>(API.music.playlist(id)),
  addToPlaylist: (id: string, songIds: string[]) =>
    api.post<null>(API.music.playlistSongs(id), { songIds }),
  removeFromPlaylist: (id: string, songId: string) =>
    api.delete<null>(API.music.playlistSong(id, songId)),
  reorderPlaylist: (id: string, orderedSongIds: string[]) =>
    api.patch<boolean>(API.music.playlistOrder(id), { orderedSongIds }),
  recordPlays: (events: PlayEventInput[]) => api.post<number>(API.music.plays, { events }),
  clearHistory: () => api.delete<null>(API.music.plays),
  /** Signed URL to save a song on the device (needs the "allow downloads" permission) */
  getSongDownload: (songId: string, request: MusicStreamRequest) =>
    api.post<MusicStreamDescriptor, MusicStreamRequest>(API.music.songDownload(songId), request),
  addToLibrary: (request: MusicDownloadRequest & { addToPlaylistId?: string }) =>
    api.post<MusicDownloadJob[]>(API.music.downloads, request),
  cancelDownload: (jobId: string) => api.delete<null>(API.music.download(jobId)),
  retryDownload: (jobId: string) => api.post<null>(API.music.downloadRetry(jobId)),
};

export const useMusicAlbums = (
  options?: QueryHookOptions<MusicAlbumSummary[]>,
): ApiQueryResult<MusicAlbumSummary[]> =>
  useApiQuery(musicLibraryKeys.albums(), API.music.albums, {
    queryKey: musicLibraryKeys.albums(),
    ...options,
  });

export const useMusicAlbum = (
  albumId: string,
  options?: QueryHookOptions<MusicAlbumDetail>,
): ApiQueryResult<MusicAlbumDetail> =>
  useApiQuery(musicLibraryKeys.album(albumId), API.music.album(albumId), {
    queryKey: musicLibraryKeys.album(albumId),
    enabled: !!albumId,
    ...options,
  });

export const useMusicArtists = (
  options?: QueryHookOptions<MusicArtistSummary[]>,
): ApiQueryResult<MusicArtistSummary[]> =>
  useApiQuery(musicLibraryKeys.artists(), API.music.artists, {
    queryKey: musicLibraryKeys.artists(),
    ...options,
  });

export const useMusicArtist = (
  artistId: string,
  options?: QueryHookOptions<MusicArtistDetail>,
): ApiQueryResult<MusicArtistDetail> =>
  useApiQuery(musicLibraryKeys.artist(artistId), API.music.artist(artistId), {
    queryKey: musicLibraryKeys.artist(artistId),
    enabled: !!artistId,
    ...options,
  });

export const useMusicPlaylists = (
  options?: QueryHookOptions<MusicPlaylistSummary[]>,
): ApiQueryResult<MusicPlaylistSummary[]> =>
  useApiQuery(musicLibraryKeys.playlists(), API.music.playlists, {
    queryKey: musicLibraryKeys.playlists(),
    ...options,
  });

export const useMusicPlaylist = (
  playlistId: string,
  options?: QueryHookOptions<MusicPlaylistDetail>,
): ApiQueryResult<MusicPlaylistDetail> =>
  useApiQuery(musicLibraryKeys.playlist(playlistId), API.music.playlist(playlistId), {
    queryKey: musicLibraryKeys.playlist(playlistId),
    enabled: !!playlistId,
    ...options,
  });

const SONGS_PAGE_SIZE = 200;

/** Every song of the music libraries, loaded page by page as the list scrolls */
export const useMusicSongs = () =>
  useInfiniteQuery({
    queryKey: musicLibraryKeys.songs(),
    initialPageParam: 0,
    queryFn: ({ pageParam }) =>
      api.get<MusicPage<MusicTrack>>(API.music.songs, {
        offset: pageParam,
        limit: SONGS_PAGE_SIZE,
      }),
    getNextPageParam: (lastPage) => {
      const next = lastPage.offset + lastPage.items.length;
      return next < lastPage.total ? next : undefined;
    },
  });

/** Songs whose title or artists contain `query` (first results only) */
export const useMusicSongSearch = (query: string, limit = 30) => {
  const term = query.trim();
  return useApiQuery<MusicPage<MusicTrack>>(['music', 'songs', 'search', term], API.music.songs, {
    queryKey: ['music', 'songs', 'search', term, limit],
    params: { q: term, limit },
    enabled: term.length >= 2,
    placeholderData: (previous) => previous,
  });
};

/** Signed stream of a song, adapted by the server to what the client can decode */
export const getMusicSongStream = (
  songId: string,
  request: MusicStreamRequest,
): Promise<MusicStreamDescriptor> =>
  api.post<MusicStreamDescriptor, MusicStreamRequest>(API.music.songStream(songId), request);
