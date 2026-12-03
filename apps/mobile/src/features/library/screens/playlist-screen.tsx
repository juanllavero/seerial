import { musicLibraryApi, musicLibraryKeys, useMusicPlaylist } from '@seerial/api';
import type { MusicTrack } from '@seerial/domain';
import { useQueryClient } from '@tanstack/react-query';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useCallback } from 'react';
// biome-ignore lint/correctness/useReactNativePlatformComponents: the app targets iOS first
import { ActionSheetIOS, Alert, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { ArtworkBackground } from '@/shared/components/artwork-background';
import { CollectionDownloadButton } from '@/shared/components/collection-download-button';
import { PlayButtons } from '@/shared/components/play-buttons';
import { PlaylistCover } from '@/shared/components/playlist-cover';
import { ErrorState, LoadingState } from '@/shared/components/screen-state';
import { SongRow } from '@/shared/components/song-row';
import { downloads } from '@/shared/offline/download-manager';
import { player } from '@/shared/player/player-controller';
import { usePlayerStore } from '@/shared/player/player-store';
import { useTrackActions } from '@/shared/player/track-actions';
import { colors } from '@/shared/theme/colors';
import { formatTotalDuration } from '@/shared/utils/format';

export default function PlaylistScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { data: playlist, isLoading, error, refetch } = useMusicPlaylist(id);
  const currentId = usePlayerStore((state) => state.queue[state.index]?.id);
  const showActions = useTrackActions();

  const play = useCallback(
    (index: number, shuffle = false) => {
      if (!playlist) return;
      void player.playTracks(playlist.tracks, index, {
        shuffle,
        context: {
          type: 'playlist',
          id: playlist.id,
          title: playlist.title,
          subtitle: 'Playlist',
          imageSrc: playlist.coverSrc ?? playlist.images[0] ?? null,
        },
      });
    },
    [playlist],
  );

  const refresh = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: musicLibraryKeys.playlists() });
    void queryClient.invalidateQueries({ queryKey: musicLibraryKeys.playlist(id) });
  }, [queryClient, id]);

  const showMenu = useCallback(() => {
    if (!playlist) return;
    const rename = () =>
      Alert.prompt(
        'Renombrar playlist',
        undefined,
        async (title) => {
          if (!title?.trim()) return;
          await musicLibraryApi.updatePlaylist(playlist.id, { title });
          refresh();
        },
        'plain-text',
        playlist.title,
      );
    const remove = () =>
      Alert.alert(
        'Eliminar playlist',
        `¿Eliminar «${playlist.title}»? Las canciones siguen en tu biblioteca.`,
        [
          { text: 'Cancelar', style: 'cancel' },
          {
            text: 'Eliminar',
            style: 'destructive',
            onPress: async () => {
              await musicLibraryApi.deletePlaylist(playlist.id);
              downloads.removeCollection('playlist', playlist.id);
              refresh();
              router.back();
            },
          },
        ],
      );

    ActionSheetIOS.showActionSheetWithOptions(
      {
        title: playlist.title,
        options: ['Renombrar', 'Eliminar playlist', 'Cancelar'],
        destructiveButtonIndex: 1,
        cancelButtonIndex: 2,
      },
      (index) => {
        if (index === 0) rename();
        if (index === 1) remove();
      },
    );
  }, [playlist, refresh, router]);

  const renderItem = useCallback(
    ({ item, index }: { item: MusicTrack; index: number }) => (
      <SongRow
        track={item}
        isCurrent={item.id === currentId}
        onPress={() => play(index)}
        onLongPress={() =>
          showActions(item, { playlistId: playlist?.id, canEditPlaylist: playlist?.canEdit })
        }
      />
    ),
    [currentId, play, showActions, playlist?.id, playlist?.canEdit],
  );

  if (isLoading) return <LoadingState />;
  if (error || !playlist) return <ErrorState message={error} onRetry={() => void refetch()} />;

  const totalDuration = playlist.tracks.reduce((total, track) => total + track.duration, 0);

  return (
    <>
      <Stack.Screen
        options={{
          title: '',
          headerTransparent: true,
          headerRight: () => (
            <View style={styles.headerButtons}>
              <CollectionDownloadButton
                collection={{
                  type: 'playlist',
                  id: playlist.id,
                  title: playlist.title,
                  subtitle: 'Playlist',
                  coverSrc: playlist.coverSrc,
                  images: playlist.images,
                }}
                tracks={playlist.tracks}
              />
              {playlist.canEdit && (
                <Pressable
                  onPress={showMenu}
                  hitSlop={10}
                  accessibilityLabel="Opciones de la playlist"
                >
                  <SymbolView name="ellipsis.circle" size={24} tintColor={colors.accent} />
                </Pressable>
              )}
            </View>
          ),
        }}
      />
      <ArtworkBackground src={playlist.coverSrc ?? playlist.images[0]}>
        <FlatList
          data={playlist.tracks}
          keyExtractor={(track, index) => `${track.id}-${index}`}
          renderItem={renderItem}
          contentInsetAdjustmentBehavior="automatic"
          ListHeaderComponent={
            <View style={styles.header}>
              <PlaylistCover playlist={playlist} size={260} />
              <View style={styles.titles}>
                <Text style={styles.title}>{playlist.title}</Text>
                {!!playlist.description && (
                  <Text style={styles.description} numberOfLines={3}>
                    {playlist.description}
                  </Text>
                )}
              </View>
              {playlist.tracks.length > 0 ? (
                <PlayButtons onPlay={() => play(0)} onShuffle={() => play(0, true)} />
              ) : (
                <Text style={styles.empty}>
                  Mantén pulsada una canción en cualquier sitio y elige «Añadir a una playlist».
                </Text>
              )}
            </View>
          }
          ListFooterComponent={
            <Text style={styles.footer}>
              {playlist.tracks.length} canciones · {formatTotalDuration(totalDuration)}
            </Text>
          }
        />
      </ArtworkBackground>
    </>
  );
}

const styles = StyleSheet.create({
  headerButtons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  header: {
    alignItems: 'center',
    gap: 18,
    paddingTop: 12,
    paddingBottom: 16,
  },
  titles: {
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 24,
  },
  title: {
    fontSize: 21,
    fontWeight: '700',
    color: colors.label,
    textAlign: 'center',
  },
  description: {
    fontSize: 14,
    color: colors.secondaryLabel,
    textAlign: 'center',
  },
  empty: {
    fontSize: 14,
    color: colors.secondaryLabel,
    textAlign: 'center',
    paddingHorizontal: 32,
  },
  footer: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 140,
    fontSize: 13,
    color: colors.secondaryLabel,
  },
});
