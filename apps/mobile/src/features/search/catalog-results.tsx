import { useCatalogSearch } from '@seerial/api';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { CatalogTrackRow } from '@/shared/catalog/catalog-track-row';
import { useCatalogTracks } from '@/shared/catalog/use-catalog-tracks';
import { MediaCard } from '@/shared/components/media-card';
import { ErrorState, MessageState } from '@/shared/components/screen-state';
import { useMediaLinks } from '@/shared/navigation/use-media-links';
import { searchStyles as styles } from './library-results';

const TOP_TRACKS = 10;

/** Search in the public catalog: any song, album or artist, playable and addable to the library */
export function CatalogResults({ query }: { query: string }) {
  const { data, isLoading, isFetching, error, refetch } = useCatalogSearch(query);
  const { openCatalogAlbum, openCatalogArtist } = useMediaLinks();
  const tracks = useCatalogTracks(data?.tracks.slice(0, TOP_TRACKS) ?? []);

  if (query.trim().length < 2) {
    return (
      <MessageState
        symbol="magnifyingglass"
        title="Busca cualquier música"
        message="Escucha lo que quieras y añádelo a tu biblioteca con el botón +."
      />
    );
  }
  if (isLoading) return <ActivityIndicator style={local.loading} />;
  if (error) return <ErrorState message={error} onRetry={() => void refetch()} />;
  if (!data || data.tracks.length + data.albums.length + data.artists.length === 0) {
    return (
      <MessageState
        symbol="magnifyingglass"
        title="Sin resultados"
        message={`No hay nada para «${query}».`}
      />
    );
  }

  const topTracks = data.tracks.slice(0, TOP_TRACKS);

  return (
    <View style={isFetching ? local.refreshing : undefined}>
      {data.artists.length > 0 && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Artistas</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.shelf}
          >
            {data.artists.slice(0, 12).map((artist) => (
              <MediaCard
                key={artist.id}
                title={artist.name}
                imageSrc={artist.pictureUrl}
                width={110}
                round
                placeholderSymbol="music.mic"
                onPress={() => openCatalogArtist(artist.id)}
              />
            ))}
          </ScrollView>
        </View>
      )}

      {topTracks.length > 0 && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Canciones</Text>
          {topTracks.map((track, index) => (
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

      {data.albums.length > 0 && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Álbumes</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.shelf}
          >
            {data.albums.slice(0, 15).map((album) => (
              <MediaCard
                key={album.id}
                title={album.title}
                subtitle={album.artist.name}
                imageSrc={album.coverUrl}
                width={150}
                onPress={() => openCatalogAlbum(album.id)}
              />
            ))}
          </ScrollView>
        </View>
      )}
    </View>
  );
}

const local = StyleSheet.create({
  loading: {
    marginTop: 60,
  },
  refreshing: {
    opacity: 0.6,
  },
});
