import { useCatalogAlbum } from '@seerial/api';
import type { CatalogTrack } from '@seerial/domain';
import { Stack, useLocalSearchParams } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useCallback, useMemo } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { CatalogTrackRow } from '@/shared/catalog/catalog-track-row';
import { useCatalogTracks } from '@/shared/catalog/use-catalog-tracks';
import { ArtworkBackground } from '@/shared/components/artwork-background';
import { ArtworkImage } from '@/shared/components/artwork-image';
import { PlayButtons } from '@/shared/components/play-buttons';
import { ErrorState, LoadingState } from '@/shared/components/screen-state';
import { useMediaLinks } from '@/shared/navigation/use-media-links';
import { colors } from '@/shared/theme/colors';
import { formatTotalDuration } from '@/shared/utils/format';

const RECORD_TYPES: Record<string, string> = {
  album: 'Álbum',
  single: 'Sencillo',
  ep: 'EP',
  compile: 'Recopilatorio',
};

export default function CatalogAlbumScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: album, isLoading, error, refetch } = useCatalogAlbum(id);
  const { openCatalogArtist, openAlbum } = useMediaLinks();

  const context = useMemo(
    () =>
      album
        ? {
            type: 'catalog-album' as const,
            id: album.id,
            title: album.title,
            subtitle: album.artist.name,
            imageSrc: album.coverUrl,
          }
        : undefined,
    [album],
  );
  const tracks = useCatalogTracks(album?.tracks ?? [], context);

  const renderItem = useCallback(
    ({ item, index }: { item: CatalogTrack; index: number }) => (
      <CatalogTrackRow
        track={item}
        variant="number"
        isCurrent={tracks.isCurrent(item)}
        jobState={tracks.jobState(item)}
        canAdd={tracks.canAdd}
        onPress={() => tracks.play(index)}
        onLongPress={() => tracks.showMenu(item)}
        onAdd={() => void tracks.addTrack(item)}
      />
    ),
    [tracks],
  );

  if (isLoading) return <LoadingState />;
  if (error || !album) return <ErrorState message={error} onRetry={() => void refetch()} />;

  const year = album.releaseDate.slice(0, 4);
  const details = [RECORD_TYPES[album.recordType], album.genres[0], year]
    .filter(Boolean)
    .join(' · ');
  const missing = album.tracks.filter((track) => !track.libraryMatch).length;
  const libraryAlbumId = album.libraryMatch?.albumId;

  return (
    <>
      <Stack.Screen
        options={{
          title: '',
          headerTransparent: true,
          headerRight: () =>
            tracks.canAdd && missing > 0 ? (
              <Pressable
                onPress={() => void tracks.addAlbum(album.id)}
                hitSlop={10}
                accessibilityLabel="Añadir el álbum a la biblioteca"
              >
                <SymbolView name="plus.circle" size={24} tintColor={colors.accent} />
              </Pressable>
            ) : null,
        }}
      />
      <ArtworkBackground src={album.coverUrl}>
        <FlatList
          data={album.tracks}
          keyExtractor={(track) => track.id}
          renderItem={renderItem}
          contentInsetAdjustmentBehavior="automatic"
          ListHeaderComponent={
            <View style={styles.header}>
              <ArtworkImage src={album.coverUrl} size={260} radius={12} resolution={1000} />
              <View style={styles.titles}>
                <Text style={styles.title}>{album.title}</Text>
                <Pressable onPress={() => openCatalogArtist(album.artist.id)}>
                  <Text style={styles.artist}>{album.artist.name}</Text>
                </Pressable>
                {!!details && <Text style={styles.details}>{details}</Text>}
                {!!libraryAlbumId && (
                  <Pressable onPress={() => openAlbum(libraryAlbumId)} style={styles.inLibrary}>
                    <SymbolView name="checkmark.circle.fill" size={13} tintColor={colors.accent} />
                    <Text style={styles.inLibraryText}>En tu biblioteca</Text>
                  </Pressable>
                )}
              </View>
              <PlayButtons onPlay={() => tracks.play(0)} onShuffle={() => tracks.play(0, true)} />
            </View>
          }
          ListFooterComponent={
            <Text style={styles.footer}>
              {album.tracks.length} canciones · {formatTotalDuration(album.duration)}
              {album.label ? `\n© ${album.label}` : ''}
            </Text>
          }
        />
      </ArtworkBackground>
    </>
  );
}

const styles = StyleSheet.create({
  header: {
    alignItems: 'center',
    gap: 18,
    paddingTop: 12,
    paddingBottom: 16,
  },
  titles: {
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 24,
  },
  title: {
    fontSize: 21,
    fontWeight: '700',
    color: colors.label,
    textAlign: 'center',
  },
  artist: {
    fontSize: 20,
    color: colors.accent,
    textAlign: 'center',
  },
  details: {
    fontSize: 13,
    fontWeight: '500',
    color: colors.secondaryLabel,
    textTransform: 'uppercase',
  },
  inLibrary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 6,
  },
  inLibraryText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.accent,
  },
  footer: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 140,
    fontSize: 13,
    color: colors.secondaryLabel,
  },
});
