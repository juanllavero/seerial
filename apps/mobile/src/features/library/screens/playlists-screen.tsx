import { musicLibraryApi, musicLibraryKeys, useMusicPlaylists } from '@seerial/api';
import type { MusicPlaylistSummary } from '@seerial/domain';
import { FlashList } from '@shopify/flash-list';
import { useQueryClient } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useCallback } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { PlaylistCover } from '@/shared/components/playlist-cover';
import { ErrorState, LoadingState, MessageState } from '@/shared/components/screen-state';
import { useMediaLinks } from '@/shared/navigation/use-media-links';
import { colors } from '@/shared/theme/colors';

export default function PlaylistsScreen() {
  const queryClient = useQueryClient();
  const { data: playlists, isLoading, error, refetch } = useMusicPlaylists();
  const { openPlaylist } = useMediaLinks();

  const createPlaylist = useCallback(() => {
    Alert.prompt('Nueva playlist', 'Nombre de la playlist', async (title) => {
      if (!title?.trim()) return;
      try {
        const created = await musicLibraryApi.createPlaylist({ title });
        await queryClient.invalidateQueries({ queryKey: musicLibraryKeys.playlists() });
        openPlaylist(created.id);
      } catch (createError) {
        Alert.alert(
          'No se pudo crear la playlist',
          createError instanceof Error ? createError.message : String(createError),
        );
      }
    });
  }, [queryClient, openPlaylist]);

  const renderItem = useCallback(
    ({ item }: { item: MusicPlaylistSummary }) => (
      <Pressable
        onPress={() => openPlaylist(item.id)}
        style={({ pressed }) => [styles.row, pressed && styles.pressed]}
      >
        <PlaylistCover playlist={item} size={60} />
        <View style={styles.texts}>
          <Text numberOfLines={1} style={styles.title}>
            {item.title}
          </Text>
          <Text style={styles.subtitle}>
            {item.songCount} canciones{item.isFolderPlaylist ? ' · Carpeta' : ''}
          </Text>
        </View>
        <SymbolView name="chevron.right" size={13} tintColor={colors.tertiaryLabel} />
      </Pressable>
    ),
    [openPlaylist],
  );

  const header = (
    <Stack.Screen
      options={{
        headerRight: () => (
          <Pressable onPress={createPlaylist} hitSlop={10} accessibilityLabel="Nueva playlist">
            <SymbolView name="plus" size={20} tintColor={colors.accent} />
          </Pressable>
        ),
      }}
    />
  );

  if (isLoading) return <LoadingState />;
  if (error) return <ErrorState message={error} onRetry={() => void refetch()} />;
  if (!playlists?.length) {
    return (
      <>
        {header}
        <MessageState
          symbol="music.note"
          title="No hay playlists"
          actionLabel="Nueva playlist"
          onAction={createPlaylist}
        />
      </>
    );
  }

  return (
    <>
      {header}
      <FlashList
        data={playlists}
        keyExtractor={(playlist) => playlist.id}
        renderItem={renderItem}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={styles.content}
      />
    </>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingBottom: 140,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 20,
    paddingVertical: 6,
  },
  pressed: {
    backgroundColor: colors.fill,
  },
  texts: {
    flex: 1,
    gap: 2,
  },
  title: {
    fontSize: 17,
    color: colors.label,
  },
  subtitle: {
    fontSize: 13,
    color: colors.secondaryLabel,
  },
});
