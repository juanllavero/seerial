import { API, apiClient, seerialQueryClient, unwrapApiPayload } from '@seerial/api';
import type { Collection, DetailsData, Library, LibraryItem, Movie, Series } from '@seerial/domain';
import { useServerStore } from '@seerial/stores';
import { buildImageColorsParams } from '@/shared/images/image-colors';
import { preloadImages } from '@/shared/images/image-preload';
import { getBackdropSize, getHeroSize, getImageSrc } from '@/shared/images/image-source';

/** The focus has to rest on a card this long: moving along a row requests nothing. */
const FOCUS_DELAY_MS = 200;
const WARM_UP_POSTERS = 14;
const WARM_UP_EPISODES = 6;

const isPlayingVideo = () => window.location.pathname.startsWith('/video-player');

/**
 * Fills the query cache with the same key and request as the hook of the screen that will read it
 * (`useApiQuery`: the key ends with the params). Returns `undefined` if it fails.
 */
async function fetchData<T>(
  key: string[],
  path: string,
  params?: Record<string, unknown>,
): Promise<T | undefined> {
  try {
    return await seerialQueryClient.ensureQueryData<T>({
      queryKey: [...key, params],
      queryFn: async () => {
        const response = await apiClient.get<T>(path, { params });
        return unwrapApiPayload<T>(response.data);
      },
      revalidateIfStale: true,
    });
  } catch {
    // The screen will ask again and show the error
    return undefined;
  }
}

/** `type` of the page: it has to be downloaded in the size that page will ask for. */
function preloadBackdrop(imageSrc: string | undefined, type: string): void {
  if (!imageSrc) return;
  const tmdbSize = type === 'movie' || type === 'series' ? getHeroSize() : getBackdropSize();
  preloadImages([getImageSrc(imageSrc, { tmdbSize })]);

  const params = buildImageColorsParams(imageSrc);
  const serverUrl = useServerStore.getState().selectedServer?.url ?? '';
  if (!params) return;
  // Same key as GradientBackground
  void seerialQueryClient.prefetchQuery({
    queryKey: ['images', 'colors', serverUrl, imageSrc],
    queryFn: async () => {
      const response = await apiClient.get(API.images.colors, { params });
      return unwrapApiPayload(response.data);
    },
    staleTime: 1000 * 60 * 30,
  });
}

const preloadLogo = (logoSrc: string | undefined) =>
  preloadImages([getImageSrc(logoSrc, { tmdbSize: 'original', transparent: true })]);

function fetchCollection(collectionId: string): void {
  void fetchData<Collection>(
    ['collections', 'get', collectionId],
    API.collections.get(collectionId),
  );
  void fetchData(['collections', 'content', collectionId], API.collections.content(collectionId));
}

export interface PrefetchTarget {
  type: string;
  id: string;
  details?: DetailsData | null;
  /** Season the series will open on. */
  seasonNumber?: number;
}

/** Requests the data and artwork of a details page before it is opened. */
export async function prefetchDetails({
  type,
  id,
  details,
  seasonNumber,
}: PrefetchTarget): Promise<void> {
  if (isPlayingVideo()) return;

  preloadLogo(details?.logoSrc);
  preloadBackdrop(details?.backgroundSrc, type);

  if (type === 'movie') {
    const movie = await fetchData<Movie>(['movies', 'get', id], API.movies.get(id));
    if (!details?.backgroundSrc) preloadBackdrop(movie?.backgroundSrc ?? movie?.coverSrc, type);
    if (movie?.collectionId) fetchCollection(movie.collectionId);
  } else if (type === 'series') {
    const series = await fetchData<Series>(['series', 'get', id], API.series.get(id), {
      include: 'all',
    });
    const season =
      series?.seasons?.find((s) => s.seasonNumber === seasonNumber) ?? series?.seasons?.[0];
    preloadBackdrop(season?.backgroundSrc || details?.backgroundSrc || series?.coverSrc, type);
    preloadImages(
      (season?.episodes ?? [])
        .toSorted((a, b) => a.episodeNumber - b.episodeNumber)
        .slice(0, WARM_UP_EPISODES)
        .map((episode) => getImageSrc(episode.video?.imgSrc, { tmdbSize: 'w500' })),
    );
  } else if (type === 'album') {
    preloadImages([getImageSrc(details?.coverSrc)]);
    await fetchData(['albums', 'get', id], API.albums.get(id));
  } else if (type === 'collection') {
    fetchCollection(id);
  } else if (type === 'playlist') {
    await fetchData(['playlists', 'getById', id], API.playlists.getById(id));
  }
}

let focusTimer: number | undefined;

export function prefetchOnFocus(target: PrefetchTarget): void {
  window.clearTimeout(focusTimer);
  focusTimer = window.setTimeout(() => void prefetchDetails(target), FOCUS_DELAY_MS);
}

/** The content of every library and the posters seen on opening it, one library at a time. */
export async function warmUpLibraries(isCancelled: () => boolean): Promise<void> {
  const libraries = await fetchData<Library[]>(['libraries', 'getAll'], API.libraries.getAll);

  for (const library of libraries ?? []) {
    if (isCancelled() || isPlayingVideo()) return;
    const content = await fetchData<LibraryItem[]>(
      ['libraries', 'content', library.id],
      API.libraries.content(library.id),
    );
    preloadImages(
      (content ?? [])
        .slice(0, WARM_UP_POSTERS)
        .map((item) => getImageSrc(item.images?.[0] ?? item.coverSrc, { tmdbSize: 'w500' })),
    );
  }
}
