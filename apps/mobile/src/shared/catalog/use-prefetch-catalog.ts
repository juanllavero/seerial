import { catalogApi } from '@seerial/api';
import type { CatalogTrack } from '@seerial/domain';
import { useEffect } from 'react';

const PREFETCH_COUNT = 10;
/** Typing a search changes the list on every key: wait until it settles */
const SETTLE_MS = 600;

/** Asks the server to prepare the catalog songs on screen, so tapping one starts sooner */
export function usePrefetchCatalog(tracks: CatalogTrack[]): void {
  const ids = tracks
    .filter((track) => !track.libraryMatch?.songId)
    .slice(0, PREFETCH_COUNT)
    .map((track) => track.id)
    .join(',');

  useEffect(() => {
    if (!ids) return;
    const timer = setTimeout(
      () => void catalogApi.prefetch(ids.split(',')).catch(() => undefined),
      SETTLE_MS,
    );
    return () => clearTimeout(timer);
  }, [ids]);
}
