import type { Album } from '../../domain/Album';

export interface AlbumsRepositoryPort {
  findAll(libraryId: string): Promise<Album[]>;
  findById(id: string, includeSongs?: boolean): Promise<Album | null>;
  create(album: Partial<Album>): Promise<Album>;
  update(id: string, album: Partial<Album>): Promise<Album>;
  delete(id: string): Promise<void>;
  findByFolder(folder: string): Promise<Album | null>;
  /** Ids of the albums of a collection whose information has not been searched online */
  findPendingMetadata(collectionId: string): Promise<string[]>;
  /** Ids of the albums an artist belongs to */
  findIdsByArtist(artistId: string): Promise<string[]>;
  removeArtistFromAlbum(artistId: string, albumId: string): Promise<void>;
  addArtistToAlbum(
    artistId: string,
    albumId: string,
  ): Promise<{ id: string; artistId: string; albumId: string }>;
}
