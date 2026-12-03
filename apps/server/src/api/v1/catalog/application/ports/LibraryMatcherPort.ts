import type { CatalogAlbum, CatalogArtist, CatalogTrack } from '@seerial/domain';

/** Finds catalog content that is already in the user library */
export interface LibraryMatcherPort {
  matchTracks<T extends CatalogTrack>(
    tracks: T[],
    allowedLibraryIds: string[] | null,
  ): Promise<T[]>;
  matchAlbums<T extends CatalogAlbum>(
    albums: T[],
    allowedLibraryIds: string[] | null,
  ): Promise<T[]>;
  matchArtists<T extends CatalogArtist>(
    artists: T[],
    allowedLibraryIds: string[] | null,
  ): Promise<T[]>;
  /** Names of the artists of the library (to personalize recommendations) */
  getLibraryArtistNames(allowedLibraryIds: string[] | null): Promise<string[]>;
  /** Forget the cached index (after importing songs) */
  invalidate(): void;
}
