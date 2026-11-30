import {
  useMusicAlbums,
  useMusicArtists,
  useMusicPlaylists,
  useMusicSongSearch,
} from '@seerial/api';
import { useMemo } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { MediaCard } from '@/shared/components/media-card';
import { MessageState } from '@/shared/components/screen-state';
import { SongRow } from '@/shared/components/song-row';
import { useMediaLinks } from '@/shared/navigation/use-media-links';
import { player } from '@/shared/player/player-controller';
import { usePlayerStore } from '@/shared/player/player-store';
import { useTrackActions } from '@/shared/player/track-actions';
import { colors } from '@/shared/theme/colors';
import { joinArtists } from '@/shared/utils/format';

const MAX_RESULTS = 12;

export const normalizeSearch = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();

/** Search in the user library: albums, artists and playlists on the device, songs on the server */
export function LibraryResults({ query }: { query: string }) {
  const term = normalizeSearch(query);
  const { data: albums } = useMusicAlbums();
  const { data: artists } = useMusicArtists();
  const { data: playlists } = useMusicPlaylists();
  const { data: songs } = useMusicSongSearch(query);
  const currentId = usePlayerStore((state) => state.queue[state.index]?.id);
  const { openAlbum, openArtist, openPlaylist } = useMediaLinks();
  const showActions = useTrackActions();

  const results = useMemo(() => {
    if (term.length < 2) return null;
    const matches = (value: string) => normalizeSearch(value).includes(term);
    return {
      artists: (artists ?? []).filter((artist) => matches(artist.name)).slice(0, MAX_RESULTS),
      albums: (albums ?? [])
        .filter(
          (album) => matches(album.title) || album.artists.some((artist) => matches(artist.name)),
        )
        .slice(0, MAX_RESULTS),
      playlists: (playlists ?? [])
        .filter((playlist) => matches(playlist.title))
        .slice(0, MAX_RESULTS),
    };
  }, [term, albums, artists, playlists]);

  const songResults = term.length >= 2 ? (songs?.items ?? []) : [];

  if (!results) {
    return (
      <MessageState
        symbol="magnifyingglass"
        title="Busca en tu biblioteca"
        message="Artistas, álbumes, canciones y playlists de tu servidor."
      />
    );
  }
  if (
    results.artists.length +
      results.albums.length +
      results.playlists.length +
      songResults.length ===
    0
  ) {
    return (
      <MessageState
        symbol="magnifyingglass"
        title="Sin resultados"
        message={`No hay nada para «${query}» en tu biblioteca.`}
      />
    );
  }

  return (
    <>
      {results.artists.length > 0 && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Artistas</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.shelf}
          >
            {results.artists.map((artist) => (
              <MediaCard
                key={artist.id}
                title={artist.name}
                imageSrc={artist.imageSrc}
                width={110}
                round
                placeholderSymbol="music.mic"
                onPress={() => openArtist(artist.id)}
              />
            ))}
          </ScrollView>
        </View>
      )}

      {songResults.length > 0 && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Canciones</Text>
          {songResults.map((track, index) => (
            <SongRow
              key={track.id}
              track={track}
              isCurrent={track.id === currentId}
              onPress={() => void player.playTracks(songResults, index)}
              onLongPress={() => showActions(track)}
            />
          ))}
        </View>
      )}

      {results.albums.length > 0 && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Álbumes</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.shelf}
          >
            {results.albums.map((album) => (
              <MediaCard
                key={album.id}
                title={album.title}
                subtitle={joinArtists(album.artists)}
                imageSrc={album.coverSrc}
                width={150}
                onPress={() => openAlbum(album.id)}
              />
            ))}
          </ScrollView>
        </View>
      )}

      {results.playlists.length > 0 && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Playlists</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.shelf}
          >
            {results.playlists.map((playlist) => (
              <MediaCard
                key={playlist.id}
                title={playlist.title}
                imageSrc={playlist.coverSrc ?? playlist.images[0]}
                width={150}
                placeholderSymbol="music.note.list"
                onPress={() => openPlaylist(playlist.id)}
              />
            ))}
          </ScrollView>
        </View>
      )}
    </>
  );
}

export const searchStyles = StyleSheet.create({
  section: {
    marginTop: 22,
    gap: 10,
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

const styles = searchStyles;
