import { useGetContinueWatching } from '@seerial/api';
import type { ContinueWatchingVideoDTO } from '@seerial/domain';
import { useServerStore } from '@seerial/stores';
import { useState } from 'react';

interface EntryEpisode {
  seriesId: string;
  episodeId: string | undefined;
}

/**
 * Episode the details of a series open on: the one the navigation asked for or, without one (a card
 * of a library, a collection...), the one the user is watching. It is decided once per visit: the
 * list of "continue watching" changes while the details are open (an episode is marked as watched)
 * and that must not move the focus. `isReady` is false until it is known.
 */
export function useEntryEpisode(
  seriesId: string | undefined,
  requestedEpisodeId: string | undefined,
): { episodeId: string | undefined; isReady: boolean } {
  const userId = useServerStore((state) => state.currentUser?.id);
  const {
    data: continueWatching,
    isLoading,
    failureCount,
  } = useGetContinueWatching<ContinueWatchingVideoDTO[]>({
    enabled: !!seriesId && !requestedEpisodeId && !!userId,
    // Same key as the home, so it usually comes from the cache
    queryKey: ['continueWatching', 'getVideos', userId],
  });

  const [entry, setEntry] = useState<EntryEpisode | null>(null);
  // If the list fails the details open without it, instead of waiting for the retries
  const isSettled = !isLoading || failureCount > 0;

  if (!seriesId) {
    if (entry) setEntry(null);
  } else if (!requestedEpisodeId && isSettled && entry?.seriesId !== seriesId) {
    // The most recently watched comes first
    const current = continueWatching?.find((element) => element.seriesId === seriesId);
    setEntry({ seriesId, episodeId: current?.episodeId });
  }

  if (requestedEpisodeId) return { episodeId: requestedEpisodeId, isReady: true };
  if (!seriesId || entry?.seriesId !== seriesId) return { episodeId: undefined, isReady: false };
  return { episodeId: entry.episodeId, isReady: true };
}
