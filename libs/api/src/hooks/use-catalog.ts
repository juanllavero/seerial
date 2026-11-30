import type {
  CatalogAlbumDetail,
  CatalogArtistDetail,
  CatalogHome,
  CatalogSearchResult,
  CatalogTrack,
  LyricsLine,
} from '@seerial/domain';
import { api } from '../client';
import { API } from '../endpoints';
import { type ApiQueryResult, type QueryHookOptions, useApiQuery } from './common';

/** Query keys of the public catalog */
export const catalogKeys = {
  all: ['catalog'] as const,
  search: (query: string) => ['catalog', 'search', query] as const,
  home: () => ['catalog', 'home'] as const,
  album: (id: string) => ['catalog', 'album', id] as const,
  artist: (id: string) => ['catalog', 'artist', id] as const,
  lyrics: (id: string) => ['catalog', 'lyrics', id] as const,
};

const CATALOG_STALE_MS = 5 * 60_000;

export const useCatalogSearch = (
  query: string,
  options?: QueryHookOptions<CatalogSearchResult>,
): ApiQueryResult<CatalogSearchResult> => {
  const term = query.trim();
  return useApiQuery(catalogKeys.search(term), API.catalog.search, {
    queryKey: catalogKeys.search(term),
    params: { q: term },
    enabled: term.length >= 2,
    staleTime: CATALOG_STALE_MS,
    placeholderData: (previous) => previous,
    ...options,
  });
};

export const useCatalogHome = (
  options?: QueryHookOptions<CatalogHome>,
): ApiQueryResult<CatalogHome> =>
  useApiQuery(catalogKeys.home(), API.catalog.home, {
    queryKey: catalogKeys.home(),
    staleTime: 30 * 60_000,
    ...options,
  });

export const useCatalogAlbum = (
  id: string,
  options?: QueryHookOptions<CatalogAlbumDetail>,
): ApiQueryResult<CatalogAlbumDetail> =>
  useApiQuery(catalogKeys.album(id), API.catalog.album(id), {
    queryKey: catalogKeys.album(id),
    enabled: !!id,
    staleTime: CATALOG_STALE_MS,
    ...options,
  });

export const useCatalogArtist = (
  id: string,
  options?: QueryHookOptions<CatalogArtistDetail>,
): ApiQueryResult<CatalogArtistDetail> =>
  useApiQuery(catalogKeys.artist(id), API.catalog.artist(id), {
    queryKey: catalogKeys.artist(id),
    enabled: !!id,
    staleTime: CATALOG_STALE_MS,
    ...options,
  });

export const useCatalogLyrics = (
  id: string,
  options?: QueryHookOptions<LyricsLine[]>,
): ApiQueryResult<LyricsLine[]> =>
  useApiQuery(catalogKeys.lyrics(id), API.catalog.trackLyrics(id), {
    queryKey: catalogKeys.lyrics(id),
    enabled: !!id,
    staleTime: 60 * 60_000,
    ...options,
  });

export interface CatalogSourceCandidate {
  videoId: string;
  title: string;
  channel: string;
  duration: number;
  score: number;
  isCurrent: boolean;
}

export const catalogApi = {
  getTrack: (id: string) => api.get<CatalogTrack>(API.catalog.track(id)),
  /** Songs similar to an artist, for autoplay */
  getRadio: (seed: { artistName?: string; artistId?: string }) =>
    api.get<CatalogTrack[]>(API.catalog.radio, seed),
  prefetch: (trackIds: string[]) => api.post<null>(API.catalog.prefetch, { trackIds }),
  getSources: (id: string) => api.get<CatalogSourceCandidate[]>(API.catalog.trackSources(id)),
  setSource: (id: string, videoId: string) =>
    api.put<null>(API.catalog.trackSource(id), { videoId }),
};
