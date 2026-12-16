import { API, apiClient } from '@seerial/api';
import type { LiveVersion } from '@seerial/domain';
import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useState } from 'react';

/** A live version is its video and, when it is a chapter, where it starts. */
export const getLiveVersionId = (version: LiveVersion): string =>
  `${version.src}|${version.start ?? ''}`;

interface Move {
  songId: string;
  /** The version being moved */
  id: string;
  /** The versions of the song, in the order shown */
  versions: LiveVersion[];
  original: LiveVersion[];
}

function withSongInOrder(all: LiveVersion[], songId: string, ordered: LiveVersion[]) {
  const position = new Map(ordered.map((version, index) => [getLiveVersionId(version), index]));
  const ofSong = all
    .filter((version) => version.songId === songId)
    .toSorted(
      (a, b) =>
        (position.get(getLiveVersionId(a)) ?? ordered.length) -
        (position.get(getLiveVersionId(b)) ?? ordered.length),
    );
  let next = 0;
  return all.map((version) => (version.songId === songId ? ofSong[next++] : version));
}

/**
 * Moving one of the live versions of a song up and down its list. The order is kept here while it
 * is moved, and saved once it is dropped.
 */
export function useLiveVersionsReorder() {
  const queryClient = useQueryClient();
  const [move, setMove] = useState<Move | null>(null);

  const start = useCallback((songId: string, versions: LiveVersion[], id: string) => {
    setMove({ songId, id, versions, original: versions });
  }, []);

  const moveBy = useCallback((direction: 'up' | 'down') => {
    setMove((current) => {
      if (!current) return current;
      const index = current.versions.findIndex(
        (version) => getLiveVersionId(version) === current.id,
      );
      const target = direction === 'up' ? index - 1 : index + 1;
      if (index === -1 || target < 0 || target >= current.versions.length) return current;

      const versions = [...current.versions];
      const [moved] = versions.splice(index, 1);
      versions.splice(target, 0, moved);
      return { ...current, versions };
    });
  }, []);

  const end = useCallback(() => {
    if (!move) return;
    setMove(null);

    const { songId, versions, original } = move;
    if (versions.every((version, index) => version === original[index])) return;

    // Shown in its new order right away; what the server answers afterwards is the same
    queryClient.setQueriesData<LiveVersion[]>({ queryKey: ['liveVersions'] }, (cached) =>
      cached ? withSongInOrder(cached, songId, versions) : cached,
    );
    apiClient
      .patch(API.songs.reorderLiveVersions(songId), {
        versions: versions.map(({ src, start }) => ({ src, start })),
      })
      .catch((error: unknown) => console.error('Error reordering live versions:', error))
      // Also after an error: the list goes back to what is saved
      .finally(() => void queryClient.invalidateQueries({ queryKey: ['liveVersions'] }));
  }, [move, queryClient]);

  return { movingId: move?.id ?? null, movingVersions: move?.versions, start, moveBy, end };
}
