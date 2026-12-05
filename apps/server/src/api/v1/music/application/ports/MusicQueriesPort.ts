import type {
  MusicAlbumDetail,
  MusicAlbumSummary,
  MusicArtistDetail,
  MusicArtistSummary,
  MusicPage,
  MusicTrack,
} from '@seerial/domain';

/**
 * Read-only queries over every music library a user can read.
 * `allowedLibraryIds` is `null` for users that can read every library (admins).
 */
export interface MusicQueriesPort {
  getAlbums(allowedLibraryIds: string[] | null): Promise<MusicAlbumSummary[]>;
  getAlbum(albumId: string): Promise<MusicAlbumDetail | null>;
  getRecentlyAdded(allowedLibraryIds: string[] | null, limit: number): Promise<MusicAlbumSummary[]>;
  getArtists(allowedLibraryIds: string[] | null): Promise<MusicArtistSummary[]>;
  getArtist(
    artistId: string,
    allowedLibraryIds: string[] | null,
  ): Promise<MusicArtistDetail | null>;
  getSongs(
    allowedLibraryIds: string[] | null,
    page: { offset: number; limit: number; search?: string },
  ): Promise<MusicPage<MusicTrack>>;
  /** Builds list rows for the given songs, keeping their order */
  toTracks(songs: SongRow[]): Promise<MusicTrack[]>;
}

/** Minimum song data needed to build a `MusicTrack` */
export interface SongRow {
  id?: string;
  albumId?: string | null;
  title: string;
  /** Own picture, used when the song has no album */
  coverSrc?: string | null;
  /** Year from the file's tags, used when the song has no album */
  year?: string | null;
  artists: string[];
  duration: number;
  trackNumber: number;
  discNumber: number;
  codec: string;
  hasDolbyAtmos: boolean;
  atmosFileSrc?: string | null;
}
