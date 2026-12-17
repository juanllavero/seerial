import { API, apiClient } from '@seerial/api';
import type { QueryClient } from '@tanstack/react-query';
import i18next from 'i18next';
import { useConnectivityStore } from '@/features/downloads/connectivity-store';
import type { ContextMenuItem } from '@/shared/components/ui/card-context-menu';

type Target = { songId: string } | { albumId: string } | { playlistId: string };

const getUrl = (target: Target) => {
  if ('songId' in target) return API.songs.refreshMetadata(target.songId);
  if ('albumId' in target) return API.albums.refreshMetadata(target.albumId);
  return API.playlists.refreshMetadata(target.playlistId);
};

/** "Update metadata" entry of the menus of a song, an album or a playlist. */
export function refreshMetadataItems(
  target: Target,
  isAdmin: boolean,
  queryClient: QueryClient,
): ContextMenuItem[] {
  if (!isAdmin || useConnectivityStore.getState().offline) return [];

  return [
    {
      label: i18next.t('updateMetadata'),
      action: () => {
        apiClient
          .post(getUrl(target))
          .then(() => queryClient.invalidateQueries())
          .catch((error) => console.error('Error updating metadata:', error));
      },
    },
  ];
}
