import type { CatalogTrack, PlayContext } from '@seerial/domain';
import { useCallback, useMemo } from 'react';
import { player } from '@/shared/player/player-controller';
import { usePlayerStore } from '@/shared/player/player-store';
import { useTrackActions } from '@/shared/player/track-actions';
import { catalogToMusicTrack } from './catalog-tracks';
import { useAddToLibrary } from './use-add-to-library';
import { usePrefetchCatalog } from './use-prefetch-catalog';

/** What every list of catalog tracks needs: play from a row, its menu, "Add to library" */
export function useCatalogTracks(tracks: CatalogTrack[], context?: PlayContext) {
  usePrefetchCatalog(tracks);
  const showActions = useTrackActions();
  const { canAdd, states, add } = useAddToLibrary();
  const playable = useMemo(() => tracks.map(catalogToMusicTrack), [tracks]);
  const currentId = usePlayerStore((state) => state.queue[state.index]?.id);

  const play = useCallback(
    (index: number, shuffle = false) =>
      void player.playTracks(playable, index, { shuffle, context }),
    [playable, context],
  );

  const showMenu = useCallback(
    (track: CatalogTrack) => showActions(catalogToMusicTrack(track)),
    [showActions],
  );

  const isCurrent = useCallback(
    (track: CatalogTrack) => {
      const playing = catalogToMusicTrack(track).id;
      return playing === currentId;
    },
    [currentId],
  );

  return {
    play,
    showMenu,
    isCurrent,
    canAdd,
    jobState: (track: CatalogTrack) => states.get(track.id) ?? null,
    addTrack: (track: CatalogTrack) => add('track', track.id),
    addAlbum: (albumId: string) => add('album', albumId),
  };
}
