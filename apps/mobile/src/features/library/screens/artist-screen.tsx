import { useCatalogSearch, useMusicArtist } from '@seerial/api';
import { type MusicAlbumSummary, splitLiveAlbums } from '@seerial/domain';
import { Stack, useLocalSearchParams } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { ArtworkBackground } from '@/shared/components/artwork-background';
import { ArtworkImage } from '@/shared/components/artwork-image';
import { MediaCard } from '@/shared/components/media-card';
import { PlayButtons } from '@/shared/components/play-buttons';
import { ErrorState, LoadingState } from '@/shared/components/screen-state';
import { SongRow } from '@/shared/components/song-row';
import { useMediaLinks } from '@/shared/navigation/use-media-links';
import { player } from '@/shared/player/player-controller';
import { usePlayerStore } from '@/shared/player/player-store';
import { useTrackActions } from '@/shared/player/track-actions';
import { colors } from '@/shared/theme/colors';

const TOP_SONGS = 5;

function AlbumShelf({ title, albums }: { title: string; albums: MusicAlbumSummary[] }) {
  const { openAlbum } = useMediaLinks();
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
            subtitle={album.year}
            imageSrc={album.coverSrc}
            width={160}
            onPress={() => openAlbum(album.id)}
          />
        ))}
      </ScrollView>
    </View>
  );
}

export default function ArtistScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: artist, isLoading, error, refetch } = useMusicArtist(id);
  const currentId = usePlayerStore((state) => state.queue[state.index]?.id);
  const { openCatalogArtist } = useMediaLinks();
  const showActions = useTrackActions();
  // The same artist in the public catalog, for the rest of the discography
  const { data: catalogResults } = useCatalogSearch(artist?.name ?? '');
  const catalogArtist = catalogResults?.artists.find(
    (candidate) => candidate.libraryMatch?.artistId === artist?.id,
  );

  if (isLoading) return <LoadingState />;
  if (error || !artist) return <ErrorState message={error} onRetry={() => void refetch()} />;

  const { albums, liveAlbums } = splitLiveAlbums(artist.albums);
  const topSongs = artist.tracks.slice(0, TOP_SONGS);
  const context = {
    type: 'artist' as const,
    id: artist.id,
    title: artist.name,
    subtitle: 'Artista',
    imageSrc: artist.imageSrc,
  };

  return (
    <>
      <Stack.Screen options={{ title: '', headerTransparent: true }} />
      <ArtworkBackground src={artist.imageSrc}>
        <ScrollView
          contentInsetAdjustmentBehavior="automatic"
          contentContainerStyle={styles.content}
        >
          <View style={styles.header}>
            <ArtworkImage
              src={artist.imageSrc}
              size={180}
              round
              resolution={600}
              placeholderSymbol="music.mic"
            />
            <Text style={styles.name}>{artist.name}</Text>
            {!!catalogArtist && (
              <Pressable
                onPress={() => openCatalogArtist(catalogArtist.id)}
                style={styles.catalogLink}
              >
                <Text style={styles.catalogLinkText}>Toda su música en el catálogo</Text>
                <SymbolView name="chevron.right" size={11} tintColor={colors.accent} />
              </Pressable>
            )}
            <PlayButtons
              disabled={artist.tracks.length === 0}
              onPlay={() => void player.playTracks(artist.tracks, 0, { context })}
              onShuffle={() => void player.playTracks(artist.tracks, 0, { shuffle: true, context })}
            />
          </View>

          {topSongs.length > 0 && (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Canciones</Text>
              {topSongs.map((track, index) => (
                <SongRow
                  key={track.id}
                  track={track}
                  isCurrent={track.id === currentId}
                  onPress={() => void player.playTracks(artist.tracks, index, { context })}
                  onLongPress={() => showActions(track)}
                />
              ))}
            </View>
          )}

          <AlbumShelf title="Álbumes" albums={albums} />
          <AlbumShelf title="Álbumes en directo" albums={liveAlbums} />
        </ScrollView>
      </ArtworkBackground>
    </>
  );
}

const styles = StyleSheet.create({
  catalogLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  catalogLinkText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.accent,
  },
  content: {
    paddingBottom: 140,
  },
  header: {
    alignItems: 'center',
    gap: 16,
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
