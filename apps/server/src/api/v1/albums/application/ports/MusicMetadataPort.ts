export interface AlbumQuery {
  title: string;
  /** Artists of the album in the library: without one that matches, nothing is accepted */
  artists: string[];
  /** Empty when the files do not say it */
  year: string;
  trackCount: number;
}

export interface AlbumFacts {
  year: string;
  genres: string[];
  coverUrl: string;
  artistName: string;
  artistImageUrl: string;
}

export interface AlbumTexts {
  /** Of the first release: Deezer gives that of its own edition, often a later one */
  year: string;
  description: string;
  artistName: string;
  artistDescription: string;
}

/**
 * Online information about the albums of the library. `null` means that the album is not known;
 * a failed request throws, so that it is asked again another time.
 */
export interface MusicMetadataPort {
  findAlbumFacts(query: AlbumQuery): Promise<AlbumFacts | null>;
  /** Texts about the album and its artist, in the language if they exist in it, or in English */
  findAlbumTexts(query: AlbumQuery, language: string): Promise<AlbumTexts | null>;
}
