import { useMusicAlbums } from '@seerial/api';
import type { MusicAlbumSummary } from '@seerial/domain';
import { FlashList } from '@shopify/flash-list';
import { useCallback } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { MediaCard } from '@/shared/components/media-card';
import { ErrorState, LoadingState, MessageState } from '@/shared/components/screen-state';
import { useMediaLinks } from '@/shared/navigation/use-media-links';
import { joinArtists } from '@/shared/utils/format';

const GAP = 14;
const H_PADDING = 20;

export default function AlbumsScreen() {
  const { width } = useWindowDimensions();
  const { data: albums, isLoading, error, refetch } = useMusicAlbums();
  const { openAlbum } = useMediaLinks();
  const cardWidth = (width - H_PADDING * 2 - GAP) / 2;

  const renderItem = useCallback(
    ({ item, index }: { item: MusicAlbumSummary; index: number }) => (
      <View style={[styles.cell, index % 2 === 0 ? styles.left : styles.right]}>
        <MediaCard
          title={item.title}
          subtitle={joinArtists(item.artists)}
          imageSrc={item.coverSrc}
          width={cardWidth}
          onPress={() => openAlbum(item.id)}
        />
      </View>
    ),
    [cardWidth, openAlbum],
  );

  if (isLoading) return <LoadingState />;
  if (error) return <ErrorState message={error} onRetry={() => void refetch()} />;
  if (!albums?.length)
    return (
      <MessageState
        title="No hay álbumes"
        message="Añade una biblioteca de música en tu servidor."
      />
    );

  return (
    <FlashList
      data={albums}
      numColumns={2}
      keyExtractor={(album) => album.id}
      renderItem={renderItem}
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={styles.content}
    />
  );
}

const styles = StyleSheet.create({
  content: {
    paddingTop: 8,
    paddingBottom: 140,
  },
  cell: {
    paddingBottom: 20,
  },
  left: {
    paddingLeft: H_PADDING,
    paddingRight: GAP / 2,
  },
  right: {
    paddingLeft: GAP / 2,
    paddingRight: H_PADDING,
  },
});
