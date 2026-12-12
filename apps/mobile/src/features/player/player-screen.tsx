import { useMusicAlbum } from '@seerial/api';
import * as Haptics from 'expo-haptics';
import { useNavigation, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  PanResponder,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';
import { isCatalogTrack } from '@/shared/catalog/catalog-tracks';
import { AnimatedArtwork } from '@/shared/components/animated-artwork';
import { ArtworkGradient } from '@/shared/components/artwork-gradient';
import MarqueeText from '@/shared/components/marquee-text';
import { AtmosBadge, Badge, LosslessBadge } from '@/shared/components/quality-badges';
import { player } from '@/shared/player/player-controller';
import { selectCurrentTrack, selectIsPlaying, usePlayerStore } from '@/shared/player/player-store';
import { useTrackActions } from '@/shared/player/track-actions';
import { ACCENT } from '@/shared/theme/colors';
import { trackSubtitle } from '@/shared/utils/format';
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

/** Height of the title row (and of the small cover it sits next to when the cover shrinks) */
const HEADER_HEIGHT = 56;
const PANEL_TOP = HEADER_HEIGHT + 16;
const MORE_SIZE = 30;
const MORPH_MS = 520;
const MORPH = { duration: MORPH_MS, easing: Easing.bezier(0.32, 0.72, 0, 1) };
const FADE_OUT_MS = 160;
// Time the player takes to leave the screen once released, depending on how fast it was thrown
const DISMISS_MIN_MS = 160;
const DISMISS_MAX_MS = 320;

const lerp = (from: number, to: number, progress: number) => {
  'worklet';
  return from + (to - from) * progress;
};

export default function PlayerScreen() {
  const router = useRouter();
  const navigation = useNavigation();
  const { height: windowHeight } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const track = usePlayerStore(selectCurrentTrack);
  const isPlaying = usePlayerStore(selectIsPlaying);
  const playbackState = usePlayerStore((state) => state.state);
  const positionMs = usePlayerStore((state) => state.positionMs);
  const durationMs = usePlayerStore((state) => state.durationMs);
  const stream = usePlayerStore((state) => state.stream);
  const error = usePlayerStore((state) => state.error);
  const [panel, setPanel] = useState<Panel>('artwork');
  // The panel whose content is mounted: it stays until its fade out ends
  const [shown, setShown] = useState<Panel>('artwork');
  const [stage, setStage] = useState({ width: 0, height: 0 });
  const showActions = useTrackActions();
  const libraryAlbumId = track && !isCatalogTrack(track) ? (track.albumId ?? '') : '';
  const { data: album } = useMusicAlbum(libraryAlbumId, { enabled: !!libraryAlbumId });

  // 0: big cover with the info below; 1: small cover with the info next to it (lyrics / queue)
  const compact = useSharedValue(0);
  const content = useSharedValue(0);
  const dragY = useSharedValue(0);

  const shownRef = useRef<Panel>('artwork');
  shownRef.current = shown;

  // Opening: the cover and the info move first; the content (heavy to mount) comes only once they
  // have arrived, and fades in. Closing: the content fades out, then the cover goes back.
  useEffect(() => {
    if (panel === 'artwork') {
      content.value = withTiming(0, { duration: FADE_OUT_MS });
      compact.value = withDelay(FADE_OUT_MS * 0.6, withTiming(0, MORPH));
      const timer = setTimeout(() => setShown('artwork'), FADE_OUT_MS + 30);
      return () => clearTimeout(timer);
    }

    const alreadyCompact = shownRef.current !== 'artwork';
    content.value = withTiming(0, { duration: FADE_OUT_MS });
    compact.value = withTiming(1, MORPH);
    const timer = setTimeout(
      () => {
        setShown(panel);
        content.value = withDelay(50, withTiming(1, { duration: 300 }));
      },
      alreadyCompact ? FADE_OUT_MS + 30 : MORPH_MS + 30,
    );
    return () => clearTimeout(timer);
  }, [panel, compact, content]);

  // The cover shrinks a little while paused, like in Apple Music
  const pauseScale = useSharedValue(1);
  useEffect(() => {
    pauseScale.value = withSpring(isPlaying ? 1 : 0.82, { damping: 14, stiffness: 140 });
  }, [isPlaying, pauseScale]);

  useEffect(() => {
    if (!track) router.back();
  }, [track, router]);

  // Swipe down on the top of the screen to close it. The view itself leaves the screen, keeping the
  // speed of the finger, and only then the route is closed, without a second animation
  const dismiss = () => {
    navigation.setOptions({ animation: 'none' });
    requestAnimationFrame(() => router.back());
  };
  const closeRef = useRef((_dy: number, _vy: number) => {});
  closeRef.current = (dy, vy) => {
    const remaining = Math.max(0, windowHeight - dy);
    // An ease out cubic starts at 3 * distance / duration: this matches the speed of the release
    const duration = Math.min(
      DISMISS_MAX_MS,
      Math.max(DISMISS_MIN_MS, (3 * remaining) / Math.max(vy, 0.01)),
    );
    dragY.value = withTiming(
      windowHeight,
      { duration, easing: Easing.out(Easing.cubic) },
      (finished) => {
        'worklet';
        if (finished) scheduleOnRN(dismiss);
      },
    );
  };
  const responder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onPanResponderMove: (_, gesture) => {
          dragY.value = Math.max(0, gesture.dy);
        },
        onPanResponderRelease: (_, gesture) => {
          if (gesture.dy > 120 || gesture.vy > 0.9) closeRef.current(gesture.dy, gesture.vy);
          else dragY.value = withSpring(0);
        },
        onPanResponderTerminate: () => {
          dragY.value = withSpring(0);
        },
      }),
    [dragY],
  );

  const stageWidth = stage.width;
  const stageHeight = stage.height;
  const artworkSize = Math.max(120, Math.min(stageWidth, stageHeight - HEADER_HEIGHT - 24));
  const artworkTop = Math.max(0, (stageHeight - HEADER_HEIGHT - 16 - artworkSize) / 2);
  const smallScale = 56 / artworkSize;
  const infoDistance = stageHeight - HEADER_HEIGHT;

  const containerStyle = useAnimatedStyle(() => ({ transform: [{ translateY: dragY.value }] }));

  // The cover is laid out once, big, in the corner; transforms move it and resize it
  const artworkStyle = useAnimatedStyle(() => {
    const progress = compact.value;
    const scale = lerp(pauseScale.value, smallScale, progress);
    return {
      shadowOpacity: 0.4 * (1 - progress),
      transform: [
        { translateX: lerp(stageWidth / 2 - artworkSize / 2, 28 - artworkSize / 2, progress) },
        { translateY: lerp(artworkTop, 28 - artworkSize / 2, progress) },
        { scale },
      ],
    };
  });
  const artworkClipStyle = useAnimatedStyle(() => ({
    borderRadius: lerp(14, 6 / smallScale, compact.value),
  }));

  // The info crosses over from below the cover to its side while it blurs out and in
  const bigInfoStyle = useAnimatedStyle(() => ({
    opacity: Math.max(0, 1 - compact.value * 2.2),
    transform: [{ translateY: -infoDistance * compact.value }],
  }));
  const smallInfoStyle = useAnimatedStyle(() => ({
    opacity: Math.max(0, compact.value * 2.2 - 1.2),
    transform: [
      { translateY: infoDistance * (1 - compact.value) },
      { translateX: -68 * (1 - compact.value) },
    ],
  }));
  const moreStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: -infoDistance * compact.value }],
  }));
  const contentStyle = useAnimatedStyle(() => ({ opacity: content.value }));

  if (!track) return null;

  const isAtmos = stream?.isAtmos ?? false;
  const isLossless = stream?.isLossless ?? track.isLossless;
  const togglePanel = (target: Panel) =>
    setPanel((current) => (current === target ? 'artwork' : target));

  return (
    // Not flattened, so the gradient is a child of this view: drawn over its background
    <Animated.View collapsable={false} style={[styles.container, containerStyle]}>
      <StatusBar style="light" />
      <ArtworkGradient src={track.coverSrc} tone="dark" />

      <View style={[styles.content, { paddingBottom: insets.bottom + 12 }]}>
        <View {...responder.panHandlers} style={[styles.handle, { paddingTop: insets.top + 8 }]}>
          <View style={styles.grabber} />
        </View>

        <View
          style={styles.stage}
          onLayout={(event) => {
            const { width, height } = event.nativeEvent.layout;
            setStage({ width, height });
          }}
        >
          {stageWidth > 0 && (
            <>
              <Animated.View
                pointerEvents="none"
                style={[styles.artwork, { width: artworkSize, height: artworkSize }, artworkStyle]}
              >
                <Animated.View style={[styles.artworkClip, artworkClipStyle]}>
                  <AnimatedArtwork
                    folder={
                      album?.id === track.albumId && album?.hasAnimatedArtwork ? album.folder : null
                    }
                    coverSrc={track.coverSrc}
                    size={artworkSize}
                    radius={14}
                  />
                </Animated.View>
              </Animated.View>

              <Animated.View
                pointerEvents={panel === 'artwork' ? 'auto' : 'none'}
                style={[
                  styles.info,
                  { top: infoDistance, width: stageWidth - MORE_SIZE - 12 },
                  bigInfoStyle,
                ]}
              >
                <MarqueeText text={track.title} style={styles.title} />
                <Text numberOfLines={1} style={styles.artist}>
                  {trackSubtitle(track)}
                </Text>
              </Animated.View>

              <Animated.View
                pointerEvents="none"
                style={[
                  styles.info,
                  { top: 0, left: 68, width: stageWidth - 68 - MORE_SIZE - 12 },
                  smallInfoStyle,
                ]}
              >
                <MarqueeText text={track.title} style={styles.compactTitle} />
                <Text numberOfLines={1} style={styles.compactArtist}>
                  {trackSubtitle(track)}
                </Text>
              </Animated.View>

              <Animated.View
                style={[
                  styles.more,
                  {
                    top: infoDistance + (HEADER_HEIGHT - MORE_SIZE) / 2,
                    left: stageWidth - MORE_SIZE,
                  },
                  moreStyle,
                ]}
              >
                <Pressable
                  hitSlop={10}
                  onPress={() => showActions(track)}
                  style={styles.moreButton}
                  accessibilityLabel="Más opciones"
                >
                  <SymbolView name="ellipsis" size={18} tintColor="white" />
                </Pressable>
              </Animated.View>

              {shown !== 'artwork' && (
                <Animated.View
                  pointerEvents={panel === 'artwork' ? 'none' : 'auto'}
                  style={[styles.panel, { top: PANEL_TOP }, contentStyle]}
                >
                  {shown === 'lyrics' ? <LyricsView track={track} /> : <QueueView />}
                </Animated.View>
              )}
            </>
          )}
        </View>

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
          <SymbolView name="speaker.fill" size={18} tintColor="rgba(255,255,255,0.7)" />
          <VolumeSlider style={styles.volume} />
          <SymbolView name="speaker.wave.3.fill" size={22} tintColor="rgba(255,255,255,0.7)" />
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
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: 'black',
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
  handle: {
    marginHorizontal: -32,
    paddingBottom: 12,
  },
  stage: {
    flex: 1,
  },
  artwork: {
    position: 'absolute',
    top: 0,
    left: 0,
    shadowColor: 'black',
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 14 },
  },
  artworkClip: {
    overflow: 'hidden',
    borderCurve: 'continuous',
  },
  info: {
    position: 'absolute',
    left: 0,
    height: HEADER_HEIGHT,
    justifyContent: 'center',
  },
  more: {
    position: 'absolute',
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
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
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
    width: MORE_SIZE,
    height: MORE_SIZE,
    borderRadius: MORE_SIZE / 2,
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
