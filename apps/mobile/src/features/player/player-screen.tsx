import { useMusicAlbum } from '@seerial/api';
import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { isCatalogTrack } from '@/shared/catalog/catalog-tracks';
import { AnimatedArtwork } from '@/shared/components/animated-artwork';
import { ArtworkImage } from '@/shared/components/artwork-image';
import { AtmosBadge, Badge, LosslessBadge } from '@/shared/components/quality-badges';
import { artworkSource } from '@/shared/images/artwork';
import { player } from '@/shared/player/player-controller';
import { selectCurrentTrack, selectIsPlaying, usePlayerStore } from '@/shared/player/player-store';
import { useTrackActions } from '@/shared/player/track-actions';
import { ACCENT } from '@/shared/theme/colors';
import { trackArtists } from '@/shared/utils/format';
import { RoutePickerView, VolumeSlider } from '../../../modules/seerial-player';
import { LyricsView } from './lyrics-view';
import { ProgressBar } from './progress-bar';
import { QueueView } from './queue-view';

type Panel = 'artwork' | 'lyrics' | 'queue';

function ControlButton({
  symbol,
  size,
  onPress,
  label,
}: {
  symbol: SymbolViewProps['name'];
  size: number;
  onPress: () => void;
  label: string;
}) {
  return (
    <Pressable
      accessibilityLabel={label}
      hitSlop={12}
      onPress={() => {
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        onPress();
      }}
      style={({ pressed }) => [styles.control, pressed && styles.pressed]}
    >
      <SymbolView name={symbol} size={size} tintColor="white" />
    </Pressable>
  );
}

export default function PlayerScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const track = usePlayerStore(selectCurrentTrack);
  const isPlaying = usePlayerStore(selectIsPlaying);
  const playbackState = usePlayerStore((state) => state.state);
  const positionMs = usePlayerStore((state) => state.positionMs);
  const durationMs = usePlayerStore((state) => state.durationMs);
  const stream = usePlayerStore((state) => state.stream);
  const error = usePlayerStore((state) => state.error);
  const [panel, setPanel] = useState<Panel>('artwork');
  const showActions = useTrackActions();
  const libraryAlbumId = track && !isCatalogTrack(track) ? (track.albumId ?? '') : '';
  const { data: album } = useMusicAlbum(libraryAlbumId, { enabled: !!libraryAlbumId });

  // The cover shrinks a little while paused, like in Apple Music
  const scale = useSharedValue(1);
  useEffect(() => {
    scale.value = withSpring(isPlaying ? 1 : 0.82, { damping: 14, stiffness: 140 });
  }, [isPlaying, scale]);
  const artworkStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  useEffect(() => {
    if (!track) router.back();
  }, [track, router]);

  if (!track) return null;

  const background = artworkSource(track.coverSrc, 300);
  const artworkSize = width - 64;
  const isAtmos = stream?.isAtmos ?? false;
  const isLossless = stream?.isLossless ?? track.isLossless;
  const togglePanel = (target: Panel) =>
    setPanel((current) => (current === target ? 'artwork' : target));

  return (
    <View style={styles.container}>
      <StatusBar style="light" />
      {background && (
        <Image
          source={background}
          style={StyleSheet.absoluteFill}
          blurRadius={70}
          contentFit="cover"
        />
      )}
      <View style={[StyleSheet.absoluteFill, styles.dim]} />

      <View
        style={[
          styles.content,
          { paddingTop: insets.top > 0 ? 14 : 24, paddingBottom: insets.bottom + 12 },
        ]}
      >
        <View style={styles.grabber} />

        {panel === 'artwork' ? (
          <View style={styles.artworkArea}>
            <Animated.View style={[styles.artworkShadow, artworkStyle]}>
              <AnimatedArtwork
                folder={
                  album?.id === track.albumId && album?.hasAnimatedArtwork ? album.folder : null
                }
                coverSrc={track.coverSrc}
                size={artworkSize}
                radius={14}
              />
            </Animated.View>
          </View>
        ) : (
          <View style={styles.compactHeader}>
            <ArtworkImage src={track.coverSrc} size={56} radius={6} />
            <View style={styles.compactTexts}>
              <Text numberOfLines={1} style={styles.compactTitle}>
                {track.title}
              </Text>
              <Text numberOfLines={1} style={styles.compactArtist}>
                {trackArtists(track)}
              </Text>
            </View>
          </View>
        )}

        {panel === 'lyrics' && (
          <View style={styles.panel}>
            <LyricsView track={track} />
          </View>
        )}
        {panel === 'queue' && (
          <View style={styles.panel}>
            <QueueView />
          </View>
        )}

        {panel === 'artwork' && (
          <View style={styles.infoRow}>
            <View style={styles.infoTexts}>
              <Text numberOfLines={1} style={styles.title}>
                {track.title}
              </Text>
              <Text numberOfLines={1} style={styles.artist}>
                {trackArtists(track)}
              </Text>
            </View>
            <Pressable
              hitSlop={10}
              onPress={() => showActions(track)}
              style={styles.moreButton}
              accessibilityLabel="Más opciones"
            >
              <SymbolView name="ellipsis" size={18} tintColor="white" />
            </Pressable>
          </View>
        )}

        <ProgressBar
          positionMs={positionMs}
          durationMs={durationMs}
          onSeek={(ms) => void player.seek(ms)}
          center={
            isAtmos ? (
              <AtmosBadge tone="light" />
            ) : isLossless ? (
              <LosslessBadge tone="light" />
            ) : isCatalogTrack(track) ? (
              <Badge label="Catálogo" tone="light" />
            ) : null
          }
        />

        {!!error && playbackState === 'error' && (
          <Text style={styles.error} numberOfLines={2}>
            {error}
          </Text>
        )}

        <View style={styles.controls}>
          <ControlButton
            symbol="backward.fill"
            size={34}
            label="Anterior"
            onPress={() => void player.previous()}
          />
          {playbackState === 'loading' ? (
            <View style={styles.control}>
              <ActivityIndicator size="large" color="white" />
            </View>
          ) : (
            <ControlButton
              symbol={isPlaying ? 'pause.fill' : 'play.fill'}
              size={50}
              label={isPlaying ? 'Pausa' : 'Reproducir'}
              onPress={() => void player.togglePlayback()}
            />
          )}
          <ControlButton
            symbol="forward.fill"
            size={34}
            label="Siguiente"
            onPress={() => void player.next()}
          />
        </View>

        <View style={styles.volumeRow}>
          <SymbolView name="speaker.fill" size={13} tintColor="rgba(255,255,255,0.6)" />
          <VolumeSlider style={styles.volume} />
          <SymbolView name="speaker.wave.3.fill" size={13} tintColor="rgba(255,255,255,0.6)" />
        </View>

        <View style={styles.bottomRow}>
          <Pressable
            hitSlop={10}
            accessibilityLabel="Letra"
            onPress={() => togglePanel('lyrics')}
            style={[styles.bottomButton, panel === 'lyrics' && styles.bottomButtonOn]}
          >
            <SymbolView
              name="quote.bubble"
              size={20}
              tintColor={panel === 'lyrics' ? 'black' : 'white'}
            />
          </Pressable>
          <RoutePickerView style={styles.routePicker} tintColor="white" activeTintColor={ACCENT} />
          <Pressable
            hitSlop={10}
            accessibilityLabel="Cola"
            onPress={() => togglePanel('queue')}
            style={[styles.bottomButton, panel === 'queue' && styles.bottomButtonOn]}
          >
            <SymbolView
              name="list.bullet"
              size={20}
              tintColor={panel === 'queue' ? 'black' : 'white'}
            />
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#1c1c1e',
  },
  dim: {
    backgroundColor: 'rgba(0,0,0,0.38)',
  },
  content: {
    flex: 1,
    paddingHorizontal: 32,
    gap: 16,
  },
  grabber: {
    alignSelf: 'center',
    width: 40,
    height: 5,
    borderRadius: 3,
    backgroundColor: 'rgba(255,255,255,0.4)',
  },
  artworkArea: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  artworkShadow: {
    shadowColor: 'black',
    shadowOpacity: 0.4,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 14 },
  },
  compactHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 8,
  },
  compactTexts: {
    flex: 1,
  },
  compactTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: 'white',
  },
  compactArtist: {
    fontSize: 15,
    color: 'rgba(255,255,255,0.65)',
  },
  panel: {
    flex: 1,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  infoTexts: {
    flex: 1,
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    color: 'white',
  },
  artist: {
    fontSize: 20,
    color: 'rgba(255,255,255,0.65)',
  },
  moreButton: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.15)',
  },
  error: {
    fontSize: 13,
    color: '#FF9F0A',
    textAlign: 'center',
  },
  controls: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-evenly',
    paddingVertical: 4,
  },
  control: {
    width: 76,
    height: 76,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.5,
    transform: [{ scale: 0.92 }],
  },
  bottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingBottom: 4,
  },
  bottomButton: {
    width: 40,
    height: 34,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bottomButtonOn: {
    backgroundColor: 'rgba(255,255,255,0.85)',
  },
  volumeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  volume: {
    flex: 1,
    height: 34,
  },
  routePicker: {
    width: 34,
    height: 34,
  },
});
