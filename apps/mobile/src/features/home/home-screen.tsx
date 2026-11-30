import {
  useCatalogHome,
  useMusicAlbums,
  useMusicPlaylists,
  useMusicRecentlyAdded,
  useMusicRecentlyPlayed,
} from '@seerial/api';
import type { CatalogShelf, CatalogTrack, MusicAlbumSummary, PlayContext } from '@seerial/domain';
import { type Href, useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { type ReactNode, useMemo } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useCatalogTracks } from '@/shared/catalog/use-catalog-tracks';
import { MediaCard } from '@/shared/components/media-card';
import { LoadingState, MessageState } from '@/shared/components/screen-state';
import { useMediaLinks } from '@/shared/navigation/use-media-links';
import { useDownloadsStore } from '@/shared/offline/downloads-store';
import { useRecentlyPlayed } from '@/shared/player/recently-played';
import { useSessionStore } from '@/shared/session/session-store';
import { colors } from '@/shared/theme/colors';
import { joinArtists } from '@/shared/utils/format';

const SHELF_SIZE = 12;

function Shelf({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
}) {
  return (
    <View style={styles.section}>
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>{title}</Text>
        {!!subtitle && <Text style={styles.sectionSubtitle}>{subtitle}</Text>}
      </View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.shelf}
      >
        {children}
      </ScrollView>
    </View>
  );
}

/** A row of songs from the catalog: tapping one plays the row from it */
function TrackShelf({ shelf }: { shelf: CatalogShelf & { tracks: CatalogTrack[] } }) {
  const context = useMemo<PlayContext | undefined>(() => undefined, []);
  const tracks = useCatalogTracks(shelf.tracks, context);
  return (
    <Shelf title={shelf.title} subtitle={shelf.subtitle}>
      {shelf.tracks.map((track, index) => (
        <MediaCard
          key={track.id}
          title={track.title}
          subtitle={joinArtists(track.artists)}
          imageSrc={track.coverUrl}
          width={150}
          onPress={() => tracks.play(index)}
        />
      ))}
    </Shelf>
  );
}

function CatalogShelfView({ shelf }: { shelf: CatalogShelf }) {
  const { openCatalogAlbum, openCatalogArtist } = useMediaLinks();
  if (shelf.tracks?.length) return <TrackShelf shelf={{ ...shelf, tracks: shelf.tracks }} />;
  if (shelf.albums?.length) {
    return (
      <Shelf title={shelf.title} subtitle={shelf.subtitle}>
        {shelf.albums.map((album) => (
          <MediaCard
            key={album.id}
            title={album.title}
            subtitle={album.artist.name}
            imageSrc={album.coverUrl}
            width={160}
            onPress={() => openCatalogAlbum(album.id)}
          />
        ))}
      </Shelf>
    );
  }
  if (shelf.artists?.length) {
    return (
      <Shelf title={shelf.title} subtitle={shelf.subtitle}>
        {shelf.artists.map((artist) => (
          <MediaCard
            key={artist.id}
            title={artist.name}
            imageSrc={artist.pictureUrl}
            width={120}
            round
            placeholderSymbol="music.mic"
            onPress={() => openCatalogArtist(artist.id)}
          />
        ))}
      </Shelf>
    );
  }
  return null;
}

/** A different selection of the library each time the app starts */
function pickRandom(albums: MusicAlbumSummary[], count: number): MusicAlbumSummary[] {
  const copy = [...albums];
  for (let index = copy.length - 1; index > 0; index--) {
    const other = Math.floor(Math.random() * (index + 1));
    [copy[index], copy[other]] = [copy[other], copy[index]];
  }
  return copy.slice(0, count);
}

export default function HomeScreen() {
  const router = useRouter();
  const user = useSessionStore((state) => state.user);
  const localRecent = useRecentlyPlayed((state) => state.items);
  const downloadedCount = useDownloadsStore(
    (state) => Object.values(state.tracks).filter((entry) => entry.state === 'done').length,
  );

  const recentlyPlayed = useMusicRecentlyPlayed();
  const recentlyAdded = useMusicRecentlyAdded();
  const albums = useMusicAlbums();
  const playlists = useMusicPlaylists();
  const catalogHome = useCatalogHome();
  const links = useMediaLinks();

  const discover = useMemo(() => pickRandom(albums.data ?? [], SHELF_SIZE), [albums.data]);
  const recent: PlayContext[] = recentlyPlayed.data?.length ? recentlyPlayed.data : localRecent;
  const isOffline = !!albums.error && !albums.data;

  const openContext = (context: PlayContext) => {
    switch (context.type) {
      case 'album':
        return links.openAlbum(context.id);
      case 'artist':
        return links.openArtist(context.id);
      case 'playlist':
        return links.openPlaylist(context.id);
      case 'catalog-album':
        return links.openCatalogAlbum(context.id);
      case 'catalog-artist':
        return links.openCatalogArtist(context.id);
      default:
        return undefined;
    }
  };

  const refresh = () => {
    void recentlyPlayed.refetch();
    void recentlyAdded.refetch();
    void albums.refetch();
    void playlists.refetch();
    void catalogHome.refetch();
  };

  if (albums.isLoading && recent.length === 0) return <LoadingState />;

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={false} onRefresh={refresh} />}
    >
      <Pressable onPress={() => router.push('/settings')} style={styles.account}>
        <Text style={styles.greeting}>Hola, {user?.username}</Text>
        <SymbolView name="person.crop.circle" size={26} tintColor={colors.accent} />
      </Pressable>

      {isOffline && (
        <Pressable
          onPress={() => router.push('/library/downloaded' as Href)}
          style={styles.offline}
        >
          <SymbolView name="wifi.slash" size={18} tintColor={colors.secondaryLabel} />
          <View style={styles.offlineTexts}>
            <Text style={styles.offlineTitle}>Sin conexión con tu servidor</Text>
            <Text style={styles.offlineMessage}>
              {downloadedCount > 0
                ? `Escucha tus ${downloadedCount} canciones descargadas`
                : 'Descarga música para escucharla sin conexión'}
            </Text>
          </View>
          {downloadedCount > 0 && (
            <SymbolView name="chevron.right" size={13} tintColor={colors.tertiaryLabel} />
          )}
        </Pressable>
      )}

      {recent.length > 0 && (
        <Shelf title="Escuchado recientemente">
          {recent.map((item) => (
            <MediaCard
              key={`${item.type}-${item.id}`}
              title={item.title}
              subtitle={item.subtitle}
              imageSrc={item.imageSrc}
              width={150}
              round={item.type === 'artist' || item.type === 'catalog-artist'}
              placeholderSymbol={
                item.type.endsWith('artist')
                  ? 'music.mic'
                  : item.type === 'playlist'
                    ? 'music.note.list'
                    : 'music.note'
              }
              onPress={() => openContext(item)}
            />
          ))}
        </Shelf>
      )}

      {catalogHome.data?.shelves.slice(0, 2).map((shelf) => (
        <CatalogShelfView key={shelf.id} shelf={shelf} />
      ))}

      {!!recentlyAdded.data?.length && (
        <Shelf title="Añadido recientemente">
          {recentlyAdded.data.map((album) => (
            <MediaCard
              key={album.id}
              title={album.title}
              subtitle={joinArtists(album.artists)}
              imageSrc={album.coverSrc}
              width={160}
              onPress={() => links.openAlbum(album.id)}
            />
          ))}
        </Shelf>
      )}

      {catalogHome.data?.shelves.slice(2, 4).map((shelf) => (
        <CatalogShelfView key={shelf.id} shelf={shelf} />
      ))}

      {discover.length > 0 && (
        <Shelf title="De tu biblioteca">
          {discover.map((album) => (
            <MediaCard
              key={album.id}
              title={album.title}
              subtitle={joinArtists(album.artists)}
              imageSrc={album.coverSrc}
              width={180}
              onPress={() => links.openAlbum(album.id)}
            />
          ))}
        </Shelf>
      )}

      {!!playlists.data?.length && (
        <Shelf title="Tus playlists">
          {playlists.data.slice(0, SHELF_SIZE).map((playlist) => (
            <MediaCard
              key={playlist.id}
              title={playlist.title}
              subtitle={`${playlist.songCount} canciones`}
              imageSrc={playlist.coverSrc ?? playlist.images[0]}
              width={150}
              placeholderSymbol="music.note.list"
              onPress={() => links.openPlaylist(playlist.id)}
            />
          ))}
        </Shelf>
      )}

      {catalogHome.data?.shelves.slice(4).map((shelf) => (
        <CatalogShelfView key={shelf.id} shelf={shelf} />
      ))}

      {!albums.isLoading && !isOffline && !albums.data?.length && recent.length === 0 && (
        <MessageState
          title="Tu biblioteca está vacía"
          message="Añade una biblioteca de música en tu servidor, o busca música en el catálogo."
        />
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingBottom: 140,
  },
  account: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 4,
  },
  greeting: {
    fontSize: 15,
    color: colors.secondaryLabel,
  },
  offline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginHorizontal: 20,
    marginTop: 16,
    padding: 14,
    borderRadius: 12,
    borderCurve: 'continuous',
    backgroundColor: colors.secondaryBackground,
  },
  offlineTexts: {
    flex: 1,
    gap: 2,
  },
  offlineTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.label,
  },
  offlineMessage: {
    fontSize: 13,
    color: colors.secondaryLabel,
  },
  section: {
    marginTop: 26,
    gap: 12,
  },
  sectionHeader: {
    paddingHorizontal: 20,
    gap: 2,
  },
  sectionTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: colors.label,
  },
  sectionSubtitle: {
    fontSize: 13,
    color: colors.secondaryLabel,
  },
  shelf: {
    gap: 14,
    paddingHorizontal: 20,
  },
});
