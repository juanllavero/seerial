import type { MusicTrack } from '@seerial/domain';
import { FlashList } from '@shopify/flash-list';
import { type Href, Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { useCallback } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { ArtworkBackground } from '@/shared/components/artwork-background';
import { ArtworkImage } from '@/shared/components/artwork-image';
import { MediaCard } from '@/shared/components/media-card';
import { PlayButtons } from '@/shared/components/play-buttons';
import { PlaylistCover } from '@/shared/components/playlist-cover';
import { MessageState } from '@/shared/components/screen-state';
import { SongRow } from '@/shared/components/song-row';
import { downloads } from '@/shared/offline/download-manager';
import { formatBytes, useOfflineLibrary } from '@/shared/offline/use-offline-library';
import { player } from '@/shared/player/player-controller';
import { usePlayerStore } from '@/shared/player/player-store';
import { useTrackActions } from '@/shared/player/track-actions';
import { colors } from '@/shared/theme/colors';
import { joinArtists } from '@/shared/utils/format';

const H_PADDING = 20;
const GAP = 14;

function useOfflineSongList(tracks: MusicTrack[]) {
  const currentId = usePlayerStore((state) => state.queue[state.index]?.id);
  const showActions = useTrackActions();
  return useCallback(
    ({ item, index }: { item: MusicTrack; index: number }) => (
      <SongRow
        track={item}
        isCurrent={item.id === currentId}
        onPress={() => void player.playTracks(tracks, index)}
        onLongPress={() => showActions(item)}
      />
    ),
    [currentId, tracks, showActions],
  );
}

function SongList({ tracks, header }: { tracks: MusicTrack[]; header?: React.ReactElement }) {
  const renderItem = useOfflineSongList(tracks);
  return (
    <FlashList
      data={tracks}
      keyExtractor={(track) => track.id}
      renderItem={renderItem}
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={styles.listContent}
      ListHeaderComponent={
        <View style={styles.listHeader}>
          {header}
          {tracks.length > 0 && (
            <PlayButtons
              onPlay={() => void player.playTracks(tracks)}
              onShuffle={() => void player.playTracks(tracks, 0, { shuffle: true })}
            />
          )}
        </View>
      }
    />
  );
}

const EMPTY = (
  <MessageState
    symbol="music.note"
    title="Nada descargado"
    message="Toca la flecha de un álbum o una playlist, o mantén pulsada una canción y elige «Descargar»."
  />
);

/** "Downloaded": the same sections as the library, only with what is on the device */
export function DownloadedScreen() {
  const router = useRouter();
  const library = useOfflineLibrary();
  const { width } = useWindowDimensions();
  const cardWidth = (width - H_PADDING * 2 - GAP) / 2;

  const entries: { label: string; symbol: SymbolViewProps['name']; count: number; href: Href }[] = [
    {
      label: 'Playlists',
      symbol: 'music.note.list',
      count: library.playlists.length,
      href: '/library/downloaded/playlists',
    },
    {
      label: 'Artistas',
      symbol: 'music.mic',
      count: library.artists.length,
      href: '/library/downloaded/artists',
    },
    {
      label: 'Álbumes',
      symbol: 'square.stack',
      count: library.albums.length,
      href: '/library/downloaded/albums',
    },
    {
      label: 'Canciones',
      symbol: 'music.note',
      count: library.tracks.length,
      href: '/library/downloaded/songs',
    },
  ];

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={styles.listContent}
    >
      <View style={styles.entries}>
        {entries.map((entry) => (
          <Pressable
            key={entry.label}
            onPress={() => router.push(entry.href)}
            style={({ pressed }) => [styles.entry, pressed && styles.pressed]}
          >
            <SymbolView name={entry.symbol} size={22} tintColor={colors.accent} />
            <Text style={styles.entryLabel}>{entry.label}</Text>
            <Text style={styles.count}>{entry.count}</Text>
            <SymbolView name="chevron.right" size={14} tintColor={colors.tertiaryLabel} />
          </Pressable>
        ))}
      </View>

      <Text style={styles.storage}>
        {library.tracks.length} canciones · {formatBytes(library.bytes)} en este iPhone
        {library.pending > 0 ? ` · descargando ${library.pending}` : ''}
      </Text>
      {library.failed > 0 && (
        <Pressable onPress={() => downloads.retryFailed()}>
          <Text style={styles.retry}>{library.failed} descargas fallidas · Reintentar</Text>
        </Pressable>
      )}

      {library.tracks.length === 0 && library.pending === 0
        ? EMPTY
        : library.albums.length > 0 && (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Álbumes</Text>
              <View style={styles.grid}>
                {library.albums.slice(0, 12).map((album) => (
                  <MediaCard
                    key={album.id}
                    title={album.title}
                    subtitle={joinArtists(album.artists)}
                    imageSrc={album.coverSrc}
                    width={cardWidth}
                    onPress={() => router.push(`/library/downloaded/album/${album.id}` as Href)}
                  />
                ))}
              </View>
            </View>
          )}
    </ScrollView>
  );
}

export function DownloadedSongsScreen() {
  const library = useOfflineLibrary();
  if (library.tracks.length === 0) return EMPTY;
  return <SongList tracks={library.tracks} />;
}

export function DownloadedAlbumsScreen() {
  const router = useRouter();
  const library = useOfflineLibrary();
  const { width } = useWindowDimensions();
  const cardWidth = (width - H_PADDING * 2 - GAP) / 2;
  if (library.albums.length === 0) return EMPTY;

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={styles.listContent}
    >
      <View style={[styles.grid, styles.gridTop]}>
        {library.albums.map((album) => (
          <MediaCard
            key={album.id}
            title={album.title}
            subtitle={joinArtists(album.artists)}
            imageSrc={album.coverSrc}
            width={cardWidth}
            onPress={() => router.push(`/library/downloaded/album/${album.id}` as Href)}
          />
        ))}
      </View>
    </ScrollView>
  );
}

export function DownloadedArtistsScreen() {
  const router = useRouter();
  const library = useOfflineLibrary();
  if (library.artists.length === 0) return EMPTY;

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={styles.listContent}
    >
      {library.artists.map((artist) => (
        <Pressable
          key={artist.id}
          onPress={() =>
            router.push(`/library/downloaded/artist/${encodeURIComponent(artist.id)}` as Href)
          }
          style={({ pressed }) => [styles.row, pressed && styles.pressed]}
        >
          <ArtworkImage src={artist.imageSrc} size={48} round placeholderSymbol="music.mic" />
          <Text numberOfLines={1} style={styles.rowTitle}>
            {artist.name}
          </Text>
          <Text style={styles.count}>{artist.tracks.length}</Text>
        </Pressable>
      ))}
    </ScrollView>
  );
}

export function DownloadedPlaylistsScreen() {
  const router = useRouter();
  const library = useOfflineLibrary();
  if (library.playlists.length === 0) return EMPTY;

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={styles.listContent}
    >
      {library.playlists.map((playlist) => (
        <Pressable
          key={playlist.id}
          onPress={() => router.push(`/library/downloaded/playlist/${playlist.id}` as Href)}
          style={({ pressed }) => [styles.row, pressed && styles.pressed]}
        >
          <PlaylistCover
            playlist={{
              id: playlist.id,
              title: playlist.title,
              description: '',
              coverSrc: playlist.coverSrc ?? null,
              images: playlist.images ?? [],
              songCount: playlist.tracks.length,
              isFolderPlaylist: false,
              canEdit: false,
            }}
            size={60}
          />
          <View style={styles.rowTexts}>
            <Text numberOfLines={1} style={styles.rowTitle}>
              {playlist.title}
            </Text>
            <Text style={styles.rowSubtitle}>{playlist.tracks.length} canciones</Text>
          </View>
        </Pressable>
      ))}
    </ScrollView>
  );
}

export function DownloadedAlbumScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const library = useOfflineLibrary();
  const album = library.albums.find((candidate) => candidate.id === id);
  if (!album) return EMPTY;

  return (
    <>
      <Stack.Screen options={{ title: '', headerTransparent: true }} />
      <ArtworkBackground src={album.coverSrc}>
        <SongList
          tracks={album.tracks}
          header={
            <View style={styles.detailHeader}>
              <ArtworkImage src={album.coverSrc} size={220} radius={12} resolution={1000} />
              <Text style={styles.detailTitle}>{album.title}</Text>
              <Text style={styles.detailSubtitle}>{joinArtists(album.artists)}</Text>
            </View>
          }
        />
      </ArtworkBackground>
    </>
  );
}

export function DownloadedArtistScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const library = useOfflineLibrary();
  const artist = library.artists.find((candidate) => candidate.id === decodeURIComponent(id ?? ''));
  if (!artist) return EMPTY;

  return (
    <>
      <Stack.Screen options={{ title: artist.name }} />
      <ArtworkBackground src={artist.tracks[0]?.coverSrc}>
        <SongList tracks={artist.tracks} />
      </ArtworkBackground>
    </>
  );
}

export function DownloadedPlaylistScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const library = useOfflineLibrary();
  const playlist = library.playlists.find((candidate) => candidate.id === id);
  if (!playlist) return EMPTY;

  return (
    <>
      <Stack.Screen options={{ title: '', headerTransparent: true }} />
      <ArtworkBackground src={playlist.coverSrc ?? playlist.images?.[0]}>
        <SongList
          tracks={playlist.tracks}
          header={
            <View style={styles.detailHeader}>
              <ArtworkImage
                src={playlist.coverSrc ?? playlist.images?.[0]}
                size={220}
                radius={12}
                placeholderSymbol="music.note.list"
              />
              <Text style={styles.detailTitle}>{playlist.title}</Text>
            </View>
          }
        />
      </ArtworkBackground>
    </>
  );
}

const styles = StyleSheet.create({
  listContent: {
    paddingBottom: 140,
  },
  listHeader: {
    paddingTop: 8,
    paddingBottom: 12,
    gap: 16,
  },
  entries: {
    marginHorizontal: H_PADDING,
  },
  entry: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingVertical: 13,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.separator,
  },
  pressed: {
    opacity: 0.5,
  },
  entryLabel: {
    flex: 1,
    fontSize: 20,
    color: colors.label,
  },
  count: {
    fontSize: 15,
    color: colors.tertiaryLabel,
    fontVariant: ['tabular-nums'],
  },
  storage: {
    marginTop: 14,
    paddingHorizontal: H_PADDING,
    fontSize: 13,
    color: colors.secondaryLabel,
  },
  retry: {
    marginTop: 6,
    paddingHorizontal: H_PADDING,
    fontSize: 13,
    fontWeight: '600',
    color: colors.accent,
  },
  section: {
    marginTop: 26,
    gap: 12,
  },
  sectionTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: colors.label,
    paddingHorizontal: H_PADDING,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: GAP,
    rowGap: 20,
    paddingHorizontal: H_PADDING,
  },
  gridTop: {
    paddingTop: 8,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: H_PADDING,
    paddingVertical: 6,
  },
  rowTexts: {
    flex: 1,
    gap: 2,
  },
  rowTitle: {
    flex: 1,
    fontSize: 17,
    color: colors.label,
  },
  rowSubtitle: {
    fontSize: 13,
    color: colors.secondaryLabel,
  },
  detailHeader: {
    alignItems: 'center',
    gap: 6,
    paddingTop: 8,
  },
  detailTitle: {
    marginTop: 10,
    fontSize: 21,
    fontWeight: '700',
    color: colors.label,
    textAlign: 'center',
    paddingHorizontal: 24,
  },
  detailSubtitle: {
    fontSize: 17,
    color: colors.accent,
    textAlign: 'center',
  },
});
