import { getApiErrorMessage, useMusicSongs } from '@seerial/api';
import type { MusicTrack } from '@seerial/domain';
import { FlashList } from '@shopify/flash-list';
import { useCallback, useMemo } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { PlayButtons } from '@/shared/components/play-buttons';
import { ErrorState, LoadingState, MessageState } from '@/shared/components/screen-state';
import { SongRow } from '@/shared/components/song-row';
import { player } from '@/shared/player/player-controller';
import { usePlayerStore } from '@/shared/player/player-store';
import { useTrackActions } from '@/shared/player/track-actions';

export default function SongsScreen() {
  const { data, isLoading, error, refetch, fetchNextPage, hasNextPage, isFetchingNextPage } =
    useMusicSongs();
  const currentId = usePlayerStore((state) => state.queue[state.index]?.id);
  const showActions = useTrackActions();
  const songs = useMemo(() => data?.pages.flatMap((page) => page.items) ?? [], [data]);

  const renderItem = useCallback(
    ({ item, index }: { item: MusicTrack; index: number }) => (
      <SongRow
        track={item}
        isCurrent={item.id === currentId}
        onPress={() => void player.playTracks(songs, index)}
        onLongPress={() => showActions(item)}
      />
    ),
    [currentId, songs, showActions],
  );

  if (isLoading) return <LoadingState />;
  if (error)
    return <ErrorState message={getApiErrorMessage(error)} onRetry={() => void refetch()} />;
  if (songs.length === 0) return <MessageState title="No hay canciones" />;

  return (
    <FlashList
      data={songs}
      keyExtractor={(song) => song.id}
      renderItem={renderItem}
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={styles.content}
      onEndReachedThreshold={0.6}
      onEndReached={() => {
        if (hasNextPage && !isFetchingNextPage) void fetchNextPage();
      }}
      ListHeaderComponent={
        <View style={styles.header}>
          <PlayButtons
            onPlay={() => void player.playTracks(songs)}
            onShuffle={() => void player.playTracks(songs, 0, { shuffle: true })}
          />
        </View>
      }
      ListFooterComponent={isFetchingNextPage ? <ActivityIndicator style={styles.footer} /> : null}
    />
  );
}

const styles = StyleSheet.create({
  content: {
    paddingBottom: 140,
  },
  header: {
    paddingTop: 8,
    paddingBottom: 12,
  },
  footer: {
    paddingVertical: 20,
  },
});
