import type { LibraryItem } from '@seerial/domain';

export interface CollectionSummaryDTO {
  id: string;
  title: string;
  itemCount: number;
}

export interface ReorderItemDTO {
  id: string;
  type: 'movie' | 'movies' | 'series' | 'show' | 'shows' | 'album' | 'albums';
}

export interface MusicExtrasDTO {
  title: string;
  subtitle?: string;
  year?: number;
  src: string;
  type: string;
  /** Resource path of the thumbnail, empty while there is none */
  thumbnailSrc?: string;
  /** The thumbnail is being generated: ask again to get it */
  thumbnailPending?: boolean;
}

export interface ReorderContentDTO {
  orderedItems: ReorderItemDTO[];
}

export interface CollectionContentDTO {
  movies: LibraryItem[];
  series: LibraryItem[];
  albums: LibraryItem[];
}

export interface CreateCollectionWithItemDTO {
  title: string;
  description?: string;
  movieIds?: string[];
  seriesIds?: string[];
  albumIds?: string[];
}
