import { useMusicArtists } from '@seerial/api';
import type { MusicArtistSummary } from '@seerial/domain';
import { FlashList } from '@shopify/flash-list';
import { SymbolView } from 'expo-symbols';
import { useCallback } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { ArtworkImage } from '@/shared/components/artwork-image';
import { ErrorState, LoadingState, MessageState } from '@/shared/components/screen-state';
import { useMediaLinks } from '@/shared/navigation/use-media-links';
import { colors } from '@/shared/theme/colors';

export default function ArtistsScreen() {
  const { data: artists, isLoading, error, refetch } = useMusicArtists();
  const { openArtist } = useMediaLinks();

  const renderItem = useCallback(
    ({ item }: { item: MusicArtistSummary }) => (
      <Pressable
        onPress={() => openArtist(item.id)}
        style={({ pressed }) => [styles.row, pressed && styles.pressed]}
      >
        <ArtworkImage src={item.imageSrc} size={48} round placeholderSymbol="music.mic" />
        <Text numberOfLines={1} style={styles.name}>
          {item.name}
        </Text>
        <SymbolView name="chevron.right" size={13} tintColor={colors.tertiaryLabel} />
      </Pressable>
    ),
    [openArtist],
  );

  if (isLoading) return <LoadingState />;
  if (error) return <ErrorState message={error} onRetry={() => void refetch()} />;
  if (!artists?.length) return <MessageState title="No hay artistas" />;

  return (
    <FlashList
      data={artists}
      keyExtractor={(artist) => artist.id}
      renderItem={renderItem}
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={styles.content}
    />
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
  name: {
    flex: 1,
    fontSize: 17,
    color: colors.label,
  },
});
