import { useMusicAlbums, useMusicRecentlyAdded } from '@seerial/api';
import { type Href, useRouter } from 'expo-router';
import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { MediaCard } from '@/shared/components/media-card';
import { useMediaLinks } from '@/shared/navigation/use-media-links';
import { colors } from '@/shared/theme/colors';
import { joinArtists } from '@/shared/utils/format';

interface Entry {
  label: string;
  symbol: SymbolViewProps['name'];
  href?: Href;
  note?: string;
}

const ENTRIES: Entry[] = [
  { label: 'Playlists', symbol: 'music.note.list', href: '/library/playlists' },
  { label: 'Artistas', symbol: 'music.mic', href: '/library/artists' },
  { label: 'Álbumes', symbol: 'square.stack', href: '/library/albums' },
  { label: 'Canciones', symbol: 'music.note', href: '/library/songs' },
  { label: 'Descargado', symbol: 'arrow.down.circle', href: '/library/downloaded' },
];

const PREVIEW_ALBUMS = 12;
const GRID_GAP = 14;
const H_PADDING = 20;

export default function LibraryScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const { openAlbum } = useMediaLinks();
  const { data: allAlbums } = useMusicAlbums();
  const { data: recentlyAdded } = useMusicRecentlyAdded();
  const albums = recentlyAdded?.length ? recentlyAdded : allAlbums;
  const cardWidth = (width - H_PADDING * 2 - GRID_GAP) / 2;

  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.content}>
      <View style={styles.list}>
        {ENTRIES.map((entry) => (
          <Pressable
            key={entry.label}
            disabled={!entry.href}
            onPress={() => entry.href && router.push(entry.href)}
            style={({ pressed }) => [styles.entry, pressed && styles.pressed]}
          >
            <SymbolView
              name={entry.symbol}
              size={22}
              tintColor={entry.href ? colors.accent : colors.tertiaryLabel}
            />
            <Text style={[styles.entryLabel, !entry.href && styles.disabled]}>{entry.label}</Text>
            {entry.note ? (
              <Text style={styles.note}>{entry.note}</Text>
            ) : (
              <SymbolView name="chevron.right" size={14} tintColor={colors.tertiaryLabel} />
            )}
          </Pressable>
        ))}
      </View>

      {!!albums?.length && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>
            {recentlyAdded?.length ? 'Añadido recientemente' : 'Álbumes'}
          </Text>
          <View style={styles.grid}>
            {albums.slice(0, PREVIEW_ALBUMS).map((album) => (
              <MediaCard
                key={album.id}
                title={album.title}
                subtitle={joinArtists(album.artists)}
                imageSrc={album.coverSrc}
                width={cardWidth}
                onPress={() => openAlbum(album.id)}
              />
            ))}
          </View>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingBottom: 140,
  },
  list: {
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
  disabled: {
    color: colors.tertiaryLabel,
  },
  note: {
    fontSize: 13,
    color: colors.tertiaryLabel,
  },
  section: {
    marginTop: 28,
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
    gap: GRID_GAP,
    rowGap: 20,
    paddingHorizontal: H_PADDING,
  },
});
