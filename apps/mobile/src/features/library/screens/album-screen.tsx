import { useMusicAlbum } from '@seerial/api';
import type { MusicTrack } from '@seerial/domain';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useCallback } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { AnimatedArtwork } from '@/shared/components/animated-artwork';
import { ArtworkBackground } from '@/shared/components/artwork-background';
import { CollectionDownloadButton } from '@/shared/components/collection-download-button';
import { PlayButtons } from '@/shared/components/play-buttons';
import { AtmosBadge, LosslessBadge } from '@/shared/components/quality-badges';
import { ErrorState, LoadingState } from '@/shared/components/screen-state';
import { SongRow } from '@/shared/components/song-row';
import { useMediaLinks } from '@/shared/navigation/use-media-links';
import { player } from '@/shared/player/player-controller';
import { usePlayerStore } from '@/shared/player/player-store';
import { useTrackActions } from '@/shared/player/track-actions';
import { colors } from '@/shared/theme/colors';
import { formatTotalDuration, joinArtists } from '@/shared/utils/format';

export default function AlbumScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: album, isLoading, error, refetch } = useMusicAlbum(id);
  const currentId = usePlayerStore((state) => state.queue[state.index]?.id);
  const { openArtist } = useMediaLinks();
  const showActions = useTrackActions();

  const play = useCallback(
    (index: number, shuffle = false) => {
      if (!album) return;
      void player.playTracks(album.tracks, index, {
        shuffle,
        context: {
          type: 'album',
          id: album.id,
          title: album.title,
          subtitle: joinArtists(album.artists),
          imageSrc: album.coverSrc,
        },
      });
    },
    [album],
  );

  const renderItem = useCallback(
    ({ item, index }: { item: MusicTrack; index: number }) => (
      <SongRow
        track={item}
        variant="number"
        isCurrent={item.id === currentId}
        onPress={() => play(index)}
        onLongPress={() => showActions(item)}
      />
    ),
    [currentId, play, showActions],
  );

  if (isLoading) return <LoadingState />;
  if (error || !album) return <ErrorState message={error} onRetry={() => void refetch()} />;

  const mainArtist = album.artists[0];
  const details = [album.genres[0], album.year].filter(Boolean).join(' · ');
  const discs = new Set(album.tracks.map((track) => track.discNumber || 1)).size;

  return (
    <>
      <Stack.Screen
        options={{
          title: '',
          headerTransparent: true,
          headerRight: () => (
            <CollectionDownloadButton
              collection={{
                type: 'album',
                id: album.id,
                title: album.title,
                subtitle: joinArtists(album.artists),
                coverSrc: album.coverSrc,
              }}
              tracks={album.tracks}
            />
          ),
        }}
      />
      <ArtworkBackground src={album.coverSrc}>
        <FlatList
          data={album.tracks}
          keyExtractor={(track) => track.id}
          renderItem={renderItem}
          contentInsetAdjustmentBehavior="automatic"
          ListHeaderComponent={
            <View style={styles.header}>
              <AnimatedArtwork
                folder={album.hasAnimatedArtwork ? album.folder : null}
                coverSrc={album.coverSrc}
                size={260}
              />
              <View style={styles.titles}>
                <Text style={styles.title}>{album.title}</Text>
                <Pressable
                  disabled={!mainArtist}
                  onPress={() => mainArtist && openArtist(mainArtist.id)}
                >
                  <Text style={styles.artist}>{joinArtists(album.artists)}</Text>
                </Pressable>
                {!!details && <Text style={styles.details}>{details}</Text>}
                {(album.hasDolbyAtmos || album.isLossless) && (
                  <View style={styles.badges}>
                    {album.hasDolbyAtmos && <AtmosBadge />}
                    {album.isLossless && <LosslessBadge />}
                  </View>
                )}
              </View>
              <PlayButtons onPlay={() => play(0)} onShuffle={() => play(0, true)} />
            </View>
          }
          ListFooterComponent={
            <Text style={styles.footer}>
              {album.tracks.length} canciones · {formatTotalDuration(album.totalDuration)}
              {discs > 1 ? ` · ${discs} discos` : ''}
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
  badges: {
    flexDirection: 'row',
    gap: 6,
    marginTop: 4,
  },
  footer: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 140,
    fontSize: 13,
    color: colors.secondaryLabel,
  },
});
