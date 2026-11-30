import type {
  CatalogAlbum,
  CatalogAlbumDetail,
  CatalogArtist,
  CatalogArtistDetail,
  CatalogSearchResult,
  CatalogTrack,
} from '@seerial/domain';

/**
 * Public music catalog (Deezer today). Results come without `libraryMatch`: the use cases add it.
 */
export interface CatalogProviderPort {
  search(query: string, limit: number): Promise<CatalogSearchResult>;
  getTrack(id: string): Promise<CatalogTrack | null>;
  getAlbum(id: string): Promise<CatalogAlbumDetail | null>;
  getArtist(id: string): Promise<CatalogArtistDetail | null>;
  /** Best artist for a name, to connect library artists with the catalog */
  findArtistByName(name: string): Promise<CatalogArtist | null>;
  getArtistAlbums(id: string, limit: number): Promise<CatalogAlbum[]>;
  getArtistTopTracks(id: string, limit: number): Promise<CatalogTrack[]>;
  getRelatedArtists(id: string, limit: number): Promise<CatalogArtist[]>;
  /** Endless mix of songs similar to the artist ones */
  getArtistRadio(id: string, limit: number): Promise<CatalogTrack[]>;
  getChartTracks(limit: number): Promise<CatalogTrack[]>;
  getChartAlbums(limit: number): Promise<CatalogAlbum[]>;
  getChartArtists(limit: number): Promise<CatalogArtist[]>;
}
