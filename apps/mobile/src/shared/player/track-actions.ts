import { catalogApi, musicLibraryApi, musicLibraryKeys, useMusicPlaylists } from '@seerial/api';
import type { MusicTrack } from '@seerial/domain';
import { useQueryClient } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { useCallback } from 'react';
// biome-ignore lint/correctness/useReactNativePlatformComponents: the app targets iOS first; Android will get its own menu
import { ActionSheetIOS, Alert } from 'react-native';
import { isCatalogTrack } from '@/shared/catalog/catalog-tracks';
import { useMediaLinks } from '@/shared/navigation/use-media-links';
import { downloads } from '@/shared/offline/download-manager';
import { useDownloadsStore } from '@/shared/offline/downloads-store';
import { useSessionStore } from '@/shared/session/session-store';
import { formatDuration } from '@/shared/utils/format';
import { player } from './player-controller';

interface Action {
  label: string;
  destructive?: boolean;
  run: () => void | Promise<void>;
}

interface TrackActionOptions {
  /** Playlist the song is shown in, to offer "Remove from this playlist" */
  playlistId?: string;
  canEditPlaylist?: boolean;
}

function showSheet(title: string, actions: Action[], message?: string): void {
  const destructiveIndex = actions.findIndex((action) => action.destructive);
  ActionSheetIOS.showActionSheetWithOptions(
    {
      title,
      message,
      options: [...actions.map((action) => action.label), 'Cancelar'],
      cancelButtonIndex: actions.length,
      destructiveButtonIndex: destructiveIndex >= 0 ? destructiveIndex : undefined,
    },
    (index) => {
      const action = actions[index];
      if (!action) return;
      Promise.resolve(action.run()).catch((error: unknown) =>
        Alert.alert('No se pudo completar', error instanceof Error ? error.message : String(error)),
      );
    },
  );
}

const success = () => void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);

/** Long-press menu of a song (library or catalog) */
export function useTrackActions() {
  const queryClient = useQueryClient();
  const user = useSessionStore((state) => state.user);
  const { data: playlists } = useMusicPlaylists();
  const links = useMediaLinks();
  const isAdmin = user?.type === 'admin';
  const canDownload = isAdmin || !!user?.allowDownloads;

  const refreshPlaylists = useCallback(
    (playlistId?: string) => {
      void queryClient.invalidateQueries({ queryKey: musicLibraryKeys.playlists() });
      if (playlistId)
        void queryClient.invalidateQueries({ queryKey: musicLibraryKeys.playlist(playlistId) });
    },
    [queryClient],
  );

  const addToLibrary = useCallback(
    async (track: MusicTrack, addToPlaylistId?: string) => {
      if (!track.catalogId) return;
      await musicLibraryApi.addToLibrary({
        type: 'track',
        catalogId: track.catalogId,
        addToPlaylistId,
      });
      void queryClient.invalidateQueries({ queryKey: musicLibraryKeys.downloads() });
      success();
    },
    [queryClient],
  );

  const createPlaylistWith = useCallback(
    (track: MusicTrack) => {
      Alert.prompt('Nueva playlist', 'Nombre de la playlist', async (title) => {
        if (!title?.trim()) return;
        try {
          if (isCatalogTrack(track)) {
            const created = await musicLibraryApi.createPlaylist({ title });
            await addToLibrary(track, created.id);
          } else {
            await musicLibraryApi.createPlaylist({ title, songIds: [track.id] });
          }
          refreshPlaylists();
          success();
        } catch (error) {
          Alert.alert(
            'No se pudo crear la playlist',
            error instanceof Error ? error.message : String(error),
          );
        }
      });
    },
    [addToLibrary, refreshPlaylists],
  );

  const chooseSource = useCallback(async (track: MusicTrack) => {
    if (!track.catalogId) return;
    const catalogId = track.catalogId;
    const sources = await catalogApi.getSources(catalogId);
    if (sources.length === 0) {
      Alert.alert('Sin alternativas', 'No se han encontrado otras fuentes para esta canción.');
      return;
    }
    showSheet(
      'Elige la fuente correcta',
      sources.map((source) => ({
        label: `${source.isCurrent ? '✓ ' : ''}${source.title} · ${source.channel} · ${formatDuration(source.duration)}`,
        run: async () => {
          await catalogApi.setSource(catalogId, source.videoId);
          success();
        },
      })),
      'Se usará para todos los usuarios del servidor',
    );
  }, []);

  return useCallback(
    (track: MusicTrack, options: TrackActionOptions = {}) => {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      const catalog = isCatalogTrack(track);
      const editablePlaylists = (playlists ?? []).filter((playlist) => playlist.canEdit);
      const actions: Action[] = [
        { label: 'Reproducir a continuación', run: () => player.playNext([track]) },
        { label: 'Reproducir al final', run: () => player.addToQueue([track]) },
      ];

      if (catalog && isAdmin) {
        actions.push({ label: 'Añadir a la biblioteca', run: () => addToLibrary(track) });
      }

      if (!catalog || isAdmin) {
        actions.push({
          label: 'Añadir a una playlist…',
          run: () =>
            showSheet('Añadir a una playlist', [
              { label: 'Nueva playlist…', run: () => createPlaylistWith(track) },
              ...editablePlaylists.map((playlist) => ({
                label: playlist.title,
                run: async () => {
                  if (catalog) await addToLibrary(track, playlist.id);
                  else await musicLibraryApi.addToPlaylist(playlist.id, [track.id]);
                  refreshPlaylists(playlist.id);
                  success();
                },
              })),
            ]),
        });
      }

      if (options.playlistId && options.canEditPlaylist && !catalog) {
        const playlistId = options.playlistId;
        actions.push({
          label: 'Quitar de esta playlist',
          destructive: true,
          run: async () => {
            await musicLibraryApi.removeFromPlaylist(playlistId, track.id);
            refreshPlaylists(playlistId);
          },
        });
      }

      if (!catalog && canDownload) {
        const downloaded = !!useDownloadsStore.getState().tracks[track.id];
        actions.push(
          downloaded
            ? {
                label: 'Eliminar descarga',
                destructive: true,
                run: () => downloads.removeTrack(track.id),
              }
            : { label: 'Descargar', run: () => downloads.downloadTracks([track]) },
        );
      }

      if (catalog) {
        if (track.catalogAlbumId) {
          const albumId = track.catalogAlbumId;
          actions.push({ label: 'Ir al álbum', run: () => links.openCatalogAlbum(albumId) });
        }
        if (track.catalogArtistId) {
          const artistId = track.catalogArtistId;
          actions.push({
            label: `Ir a ${track.artists[0] ?? 'el artista'}`,
            run: () => links.openCatalogArtist(artistId),
          });
        }
        if (isAdmin) actions.push({ label: 'Fuente incorrecta…', run: () => chooseSource(track) });
      } else {
        if (track.albumId) {
          const albumId = track.albumId;
          actions.push({ label: 'Ir al álbum', run: () => links.openAlbum(albumId) });
        }
        const artist = track.albumArtists[0];
        if (artist)
          actions.push({ label: `Ir a ${artist.name}`, run: () => links.openArtist(artist.id) });
      }

      showSheet(track.title, actions);
    },
    [
      playlists,
      isAdmin,
      canDownload,
      addToLibrary,
      createPlaylistWith,
      refreshPlaylists,
      chooseSource,
      links,
    ],
  );
}
