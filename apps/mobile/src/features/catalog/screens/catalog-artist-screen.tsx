import { useCatalogArtist } from '@seerial/api';
import { type CatalogAlbum, splitLiveAlbums } from '@seerial/domain';
import { Stack, useLocalSearchParams } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { CatalogTrackRow } from '@/shared/catalog/catalog-track-row';
import { useCatalogTracks } from '@/shared/catalog/use-catalog-tracks';
import { ArtworkBackground } from '@/shared/components/artwork-background';
import { ArtworkImage } from '@/shared/components/artwork-image';
import { MediaCard } from '@/shared/components/media-card';
import { PlayButtons } from '@/shared/components/play-buttons';
import { ErrorState, LoadingState } from '@/shared/components/screen-state';
import { useMediaLinks } from '@/shared/navigation/use-media-links';
import { colors } from '@/shared/theme/colors';

function AlbumShelf({ title, albums }: { title: string; albums: CatalogAlbum[] }) {
  const { openCatalogAlbum } = useMediaLinks();
  if (albums.length === 0) return null;
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.shelf}
      >
        {albums.map((album) => (
          <MediaCard
            key={album.id}
            title={album.title}
            subtitle={album.releaseDate.slice(0, 4)}
            imageSrc={album.coverUrl}
            width={150}
            onPress={() => openCatalogAlbum(album.id)}
          />
        ))}
      </ScrollView>
    </View>
  );
}

export default function CatalogArtistScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: artist, isLoading, error, refetch } = useCatalogArtist(id);
  const { openCatalogArtist, openArtist } = useMediaLinks();

  const context = useMemo(
    () =>
      artist
        ? {
            type: 'catalog-artist' as const,
            id: artist.id,
            title: artist.name,
            subtitle: 'Artista',
            imageSrc: artist.pictureUrl,
          }
        : undefined,
    [artist],
  );
  const tracks = useCatalogTracks(artist?.topTracks ?? [], context);

  if (isLoading) return <LoadingState />;
  if (error || !artist) return <ErrorState message={error} onRetry={() => void refetch()} />;

  const libraryArtistId = artist.libraryMatch?.artistId;
  const { albums, liveAlbums } = splitLiveAlbums(artist.albums);

  return (
    <>
      <Stack.Screen options={{ title: '', headerTransparent: true }} />
      <ArtworkBackground src={artist.pictureUrl}>
        <ScrollView
          contentInsetAdjustmentBehavior="automatic"
          contentContainerStyle={styles.content}
        >
          <View style={styles.header}>
            <ArtworkImage
              src={artist.pictureUrl}
              size={180}
              round
              resolution={600}
              placeholderSymbol="music.mic"
            />
            <Text style={styles.name}>{artist.name}</Text>
            {!!libraryArtistId && (
              <Pressable onPress={() => openArtist(libraryArtistId)} style={styles.inLibrary}>
                <SymbolView name="checkmark.circle.fill" size={13} tintColor={colors.accent} />
                <Text style={styles.inLibraryText}>Ver en tu biblioteca</Text>
              </Pressable>
            )}
            {artist.topTracks.length > 0 && (
              <PlayButtons onPlay={() => tracks.play(0)} onShuffle={() => tracks.play(0, true)} />
            )}
          </View>

          {artist.topTracks.length > 0 && (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Canciones top</Text>
              {artist.topTracks.map((track, index) => (
                <CatalogTrackRow
                  key={track.id}
                  track={track}
                  isCurrent={tracks.isCurrent(track)}
                  jobState={tracks.jobState(track)}
                  canAdd={tracks.canAdd}
                  onPress={() => tracks.play(index)}
                  onLongPress={() => tracks.showMenu(track)}
                  onAdd={() => void tracks.addTrack(track)}
                />
              ))}
            </View>
          )}

          <AlbumShelf title="Álbumes" albums={albums} />
          <AlbumShelf title="Álbumes en directo" albums={liveAlbums} />
          <AlbumShelf title="Sencillos y EP" albums={artist.singles} />

          {artist.related.length > 0 && (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Artistas similares</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.shelf}
              >
                {artist.related.map((related) => (
                  <MediaCard
                    key={related.id}
                    title={related.name}
                    imageSrc={related.pictureUrl}
                    width={120}
                    round
                    placeholderSymbol="music.mic"
                    onPress={() => openCatalogArtist(related.id)}
                  />
                ))}
              </ScrollView>
            </View>
          )}
        </ScrollView>
      </ArtworkBackground>
    </>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingBottom: 140,
  },
  header: {
    alignItems: 'center',
    gap: 14,
    paddingTop: 12,
    paddingBottom: 8,
  },
  name: {
    fontSize: 28,
    fontWeight: '800',
    color: colors.label,
    textAlign: 'center',
    paddingHorizontal: 20,
  },
  inLibrary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  inLibraryText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.accent,
  },
  section: {
    marginTop: 24,
    gap: 8,
  },
  sectionTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: colors.label,
    paddingHorizontal: 20,
  },
  shelf: {
    gap: 14,
    paddingHorizontal: 20,
  },
});
