import type { Album, Library, Movie, PlayBackInfo, PlayList, Series, Video } from '@seerial/domain';

export type DownloadQuality = 'original' | '2160p' | '1080p' | '720p';
export type DownloadKind = 'movie' | 'episode' | 'song';
export type DownloadStatus = 'queued' | 'converting' | 'downloading' | 'done' | 'error';

/** A video or a song kept on the device. */
export interface DownloadEntry {
  /** `video:<id>` or `song:<id>` */
  key: string;
  kind: DownloadKind;
  id: string;
  title: string;
  serverUrl: string;
  quality: DownloadQuality;
  status: DownloadStatus;
  /** 0 to 1, of the step in course */
  progress: number;
  size: number;
  path?: string;
  error?: string;
  jobId?: string;
  movieId?: string;
  seriesId?: string;
  seasonId?: string;
  episodeId?: string;
  albumId?: string;
  /** Playlists it was downloaded with */
  playlistIds: string[];
  /** Downloaded by itself or with its album, not only as part of a playlist */
  inAlbum?: boolean;
  /** Local subtitle files, by their name next to the original */
  subtitles?: Record<string, string>;
  addedAt: number;
}

export interface LocalWatch {
  timeWatched: number;
  watched: boolean;
  /** Not sent to the server yet */
  dirty: boolean;
  updatedAt: number;
}

export interface Catalog {
  /** Where new media files go */
  folder?: string;
  entries: Record<string, DownloadEntry>;
  movies: Record<string, Movie>;
  series: Record<string, Series>;
  albums: Record<string, Album>;
  playlists: Record<string, PlayList>;
  libraries: Record<string, Library>;
  videos: Record<string, Video>;
  playbackInfo: Record<string, PlayBackInfo>;
  segments: Record<string, unknown>;
  lyrics: Record<string, unknown>;
  /** Name of the local copy, by the address used in the metadata */
  images: Record<string, string>;
  /** Progress by user and video */
  watch: Record<string, Record<string, LocalWatch>>;
  lastUserId?: string;
  lastServerUrl?: string;
}

export const emptyCatalog = (): Catalog => ({
  entries: {},
  movies: {},
  series: {},
  albums: {},
  playlists: {},
  libraries: {},
  videos: {},
  playbackInfo: {},
  segments: {},
  lyrics: {},
  images: {},
  watch: {},
});

export const videoKey = (id: string) => `video:${id}`;
export const songKey = (id: string) => `song:${id}`;
