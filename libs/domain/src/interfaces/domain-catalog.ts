/**
 * Public music catalog (Deezer behind the server `/catalog` endpoints) and the jobs that add its
 * content to a Seerial library (downloaded by the server with yt-dlp).
 */

export interface CatalogArtistRef {
  id: string;
  name: string;
}

/** Same content in the user library, when there is one */
export interface LibraryMatch {
  songId?: string;
  albumId?: string;
  artistId?: string;
}

export type MusicDownloadState =
  | 'queued'
  | 'downloading'
  | 'tagging'
  | 'importing'
  | 'done'
  | 'failed';

export interface CatalogTrack {
  id: string;
  title: string;
  artists: CatalogArtistRef[];
  albumId: string | null;
  albumTitle: string | null;
  coverUrl: string | null;
  /** Seconds */
  duration: number;
  trackNumber: number;
  discNumber: number;
  explicit: boolean;
  isrc?: string;
  releaseDate?: string;
  libraryMatch: LibraryMatch | null;
  /** State of the job adding it to the library, if any */
  downloadState?: MusicDownloadState | null;
}

export type CatalogRecordType = 'album' | 'single' | 'ep' | 'compile';

export interface CatalogAlbum {
  id: string;
  title: string;
  artist: CatalogArtistRef;
  coverUrl: string | null;
  releaseDate: string;
  recordType: CatalogRecordType;
  trackCount: number;
  explicit: boolean;
  libraryMatch: LibraryMatch | null;
}

export interface CatalogAlbumDetail extends CatalogAlbum {
  genres: string[];
  label: string;
  /** Seconds */
  duration: number;
  tracks: CatalogTrack[];
}

export interface CatalogArtist {
  id: string;
  name: string;
  pictureUrl: string | null;
  fans: number;
  libraryMatch: LibraryMatch | null;
}

export interface CatalogArtistDetail extends CatalogArtist {
  topTracks: CatalogTrack[];
  albums: CatalogAlbum[];
  singles: CatalogAlbum[];
  related: CatalogArtist[];
}

export interface CatalogSearchResult {
  tracks: CatalogTrack[];
  albums: CatalogAlbum[];
  artists: CatalogArtist[];
}

/** A row of the Home page */
export interface CatalogShelf {
  id: string;
  title: string;
  subtitle?: string;
  tracks?: CatalogTrack[];
  albums?: CatalogAlbum[];
  artists?: CatalogArtist[];
}

export interface CatalogHome {
  shelves: CatalogShelf[];
}

export interface MusicDownloadJob {
  id: string;
  catalogTrackId: string;
  catalogAlbumId: string | null;
  title: string;
  artist: string;
  album: string;
  coverUrl: string | null;
  state: MusicDownloadState;
  error: string | null;
  /** Song created in the library, once imported */
  songId: string | null;
  createdAt: number;
  updatedAt: number;
}

export interface MusicDownloadRequest {
  type: 'track' | 'album';
  catalogId: string;
  /** Destination music library; the first one when omitted */
  libraryId?: string;
}
