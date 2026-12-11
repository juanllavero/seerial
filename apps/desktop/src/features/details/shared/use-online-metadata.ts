import { API, apiClient } from '@seerial/api';
import type { Album, DetailsData } from '@seerial/domain';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo } from 'react';

/**
 * Asks the server to complete an album with online information, the first time it is opened. The
 * data on screen is refreshed with what it finds.
 */
export function useAlbumMetadata(album: Album | undefined) {
  const queryClient = useQueryClient();
  const albumId = album && !album.metadataFetchedAt ? album.id : undefined;

  useEffect(() => {
    if (!albumId) return;

    apiClient
      .post(API.albums.metadata(albumId))
      .then(() => queryClient.invalidateQueries({ queryKey: ['albums', 'get', albumId] }))
      // Nothing on screen depends on it: it is tried again the next time
      .catch((error) => console.warn('Album information not completed:', error));
  }, [albumId, queryClient]);
}

/** The same for the albums of a collection (not for the collection, which is the user's) */
export function useCollectionAlbumsMetadata(collectionId: string, hasAlbums: boolean) {
  useEffect(() => {
    if (!collectionId || !hasAlbums) return;

    // The server tells about each album as it changes
    apiClient
      .post(API.collections.albumsMetadata(collectionId))
      .catch((error) => console.warn('Album information not completed:', error));
  }, [collectionId, hasAlbums]);
}

/**
 * Header of an album: what the card that opened it knew, with what the album knows and the card
 * did not (information found online while the page is open).
 */
export function useAlbumHeader(
  album: Album | undefined,
  cached: DetailsData | undefined,
): DetailsData | undefined {
  return useMemo(() => {
    if (!album) return cached;

    return {
      ...cached,
      title: cached?.title || album.title,
      year: cached?.year || album.year,
      genres: cached?.genres || album.genres?.join(', ') || '',
      description: cached?.description || album.description || '',
      coverSrc: cached?.coverSrc || album.coverSrc,
    };
  }, [album, cached]);
}
