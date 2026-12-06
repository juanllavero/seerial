import { useCatalogLyrics, useGetSongLyrics } from '@seerial/api';
import {
  type AlignedPair,
  buildLyricGroups,
  groupAlignedPairsIntoWords,
  type LyricDisplayLine,
  type LyricGroup,
  type LyricSegment,
  type LyricsLine,
  type MusicTrack,
} from '@seerial/domain';
import { BlurView } from 'expo-blur';
import * as Haptics from 'expo-haptics';
import { SymbolView } from 'expo-symbols';
import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  FadeIn,
  FadeOut,
  type SharedValue,
  scrollTo,
  useAnimatedReaction,
  useAnimatedRef,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { isCatalogTrack } from '@/shared/catalog/catalog-tracks';
import { offlineDb } from '@/shared/offline/offline-db';
import { player } from '@/shared/player/player-controller';
import { useSettingsStore } from '@/shared/settings/settings-store';
import { FadeEdgeView, TextBlurView } from '../../../modules/seerial-player';
import { useLyricsClock } from './use-lyrics-clock';

/** Opacity of the part of a word that has not been sung yet */
const DIMMED = 0.3;
/** Pause the automatic scroll for a while after the user scrolls by hand */
const MANUAL_SCROLL_PAUSE_MS = 3500;
/** Apple Music moves fast at the start of a line change and settles slowly */
const SCROLL_EASING = Easing.bezier(0.22, 1, 0.36, 1);
const SCROLL_DURATION_MS = 750;
const FADE = { duration: 450, easing: Easing.out(Easing.cubic) };
/** Where the active line rests, as a fraction of the visible height */
const ACTIVE_LINE_ANCHOR = 0.16;
/** Lines this close to the active one are drawn blurred; the rest stay hidden */
const BLUR_REACH = 5;
/** Room on each side of the lines for the blur to spread into */
const BLEED = 20;
/** Space between the lines and the sides of the lyrics */
const LINE_MARGIN = 24;
function blurOpacity(distance: number) {
  if (distance <= 1) return 0.8;
  if (distance === 2) return 0.55;
  if (distance === 3) return 0.38;
  return 0.22;
}

/** The farther a line is, the blurrier */
function blurRadius(distance: number) {
  return Math.min(2 + distance * 1.5, 7);
}

// --- Words ------------------------------------------------------------------------------------

/** A word of a synced line, lit up from left to right while it is sung (like desktop) */
const LiveSegment = memo(function LiveSegment({
  segment,
  position,
  textStyle,
}: {
  segment: LyricSegment;
  position: SharedValue<number>;
  textStyle: object;
}) {
  const [width, setWidth] = useState(0);
  const start = segment.startTime;
  const end = Math.max(segment.endTime ?? start + 0.3, start + 0.12);

  const clip = useAnimatedStyle(() => {
    const progress = (position.value - start) / (end - start);
    return { width: width * Math.min(1, Math.max(0, progress)) };
  });

  return (
    <View>
      <Text
        style={[textStyle, styles.dim]}
        onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      >
        {segment.text}
      </Text>
      <Animated.View pointerEvents="none" style={[styles.clip, clip]}>
        <Text
          numberOfLines={1}
          ellipsizeMode="clip"
          style={[textStyle, styles.lit, styles.clipText, { width: width + 4 }]}
        >
          {segment.text}
        </Text>
      </Animated.View>
    </View>
  );
});

function Segments({
  segments,
  textStyle,
  live,
  position,
}: {
  segments: LyricSegment[];
  textStyle: object;
  live: boolean;
  position: SharedValue<number>;
}) {
  return segments.map((segment, index) =>
    live ? (
      <LiveSegment
        key={`${segment.startTime}-${index}`}
        segment={segment}
        position={position}
        textStyle={textStyle}
      />
    ) : (
      <Text key={`${segment.startTime}-${index}`} style={[textStyle, styles.lit]}>
        {segment.text}
      </Text>
    ),
  );
}

const UNBREAKABLE_SCRIPTS =
  /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}\p{Script=Thai}]/u;
const WORD_CHAR = /[\p{L}\p{M}\p{N}'’]/u;

/** Syllables of the same word must not be split by a line wrap */
function continuesWord(previous: LyricSegment, next: LyricSegment): boolean {
  const last = Array.from(previous.text).at(-1) ?? ' ';
  const first = Array.from(next.text)[0] ?? ' ';
  return (
    WORD_CHAR.test(last) &&
    WORD_CHAR.test(first) &&
    !UNBREAKABLE_SCRIPTS.test(last) &&
    !UNBREAKABLE_SCRIPTS.test(first)
  );
}

function groupSegmentsIntoWords(segments: LyricSegment[]): LyricSegment[][] {
  const words: LyricSegment[][] = [];
  for (const segment of segments) {
    const current = words.at(-1);
    const previous = current?.at(-1);
    if (current && previous && continuesWord(previous, segment)) current.push(segment);
    else words.push([segment]);
  }
  return words;
}

/** Pairs each original syllable with its transliteration (same sync point), grouped in words */
function buildAlignedWords(original: LyricDisplayLine, pronunciation: LyricDisplayLine) {
  const byIndex = (line: LyricDisplayLine) => {
    const map = new Map<number, LyricSegment>();
    for (const segment of line.segments) {
      if (segment.alignmentTrackIndex !== undefined) map.set(segment.alignmentTrackIndex, segment);
    }
    return map;
  };
  const orig = byIndex(original);
  const pron = byIndex(pronunciation);
  const max = Math.max(-1, ...orig.keys(), ...pron.keys());

  const pairs: AlignedPair[] = [];
  for (let i = 0; i <= max; i++) pairs.push({ orig: orig.get(i), pron: pron.get(i) });
  return groupAlignedPairsIntoWords(pairs.filter((pair) => pair.orig || pair.pron));
}

// --- Content of a line ------------------------------------------------------------------------

interface ContentProps {
  group: LyricGroup;
  /** Words fill progressively; otherwise everything is plain white text */
  live: boolean;
  position: SharedValue<number>;
}

const LineContent = memo(function LineContent({ group, live, position }: ContentProps) {
  const alignRight = group.agent === 'v2';
  const [first, second] = group.lines;
  const aligned = !!first?.alignmentTrackWidths && !!second?.alignmentTrackWidths;
  const words = useMemo(
    () => (aligned && first && second ? buildAlignedWords(first, second) : []),
    [aligned, first, second],
  );
  const rest = aligned ? group.lines.slice(2) : group.lines;
  const restOffset = aligned ? 2 : 0;
  const rowAlign = alignRight ? styles.wordsRight : null;

  return (
    <View style={[styles.group, alignRight && styles.groupRight]}>
      {aligned && (
        <View style={[styles.alignedWords, rowAlign]}>
          {words.map((word, index) => {
            const origSegments = word.flatMap((pair) => (pair.orig ? [pair.orig] : []));
            const pronSegments = word.flatMap((pair) => (pair.pron ? [pair.pron] : []));
            const key = word[0].orig?.startTime ?? word[0].pron?.startTime ?? index;
            return (
              <View key={`${key}-${index}`} style={styles.column}>
                <View style={styles.row}>
                  <Segments
                    segments={origSegments}
                    textStyle={styles.original}
                    live={live}
                    position={position}
                  />
                </View>
                <View style={styles.row}>
                  <Segments
                    segments={pronSegments}
                    textStyle={styles.pronunciation}
                    live={live}
                    position={position}
                  />
                </View>
              </View>
            );
          })}
        </View>
      )}

      {rest.map((line, offset) => {
        const lineIndex = offset + restOffset;
        const textStyle = lineIndex === 0 ? styles.original : styles.secondary;
        if (!line.isEnhanced || line.segments.length === 0) {
          return (
            <Text
              key={`${lineIndex}-${line.text}`}
              style={[textStyle, styles.lit, alignRight && styles.textRight]}
            >
              {line.text}
            </Text>
          );
        }
        return (
          <View key={`${lineIndex}-${line.text}`} style={[styles.words, rowAlign]}>
            {groupSegmentsIntoWords(line.segments).map((word) => (
              <View key={`${word[0].startTime}-${word[0].text}`} style={styles.row}>
                <Segments segments={word} textStyle={textStyle} live={live} position={position} />
              </View>
            ))}
          </View>
        );
      })}

      {!!group.backgroundVocals?.length && (
        <View style={[styles.words, rowAlign]}>
          {groupSegmentsIntoWords(group.backgroundVocals).map((word) => (
            <View key={`bg-${word[0].startTime}-${word[0].text}`} style={styles.row}>
              <Segments
                segments={word}
                textStyle={styles.backgroundText}
                live={live}
                position={position}
              />
            </View>
          ))}
        </View>
      )}

      {!!group.translationText && (
        <Text style={[styles.translation, styles.lit, alignRight && styles.textRight]}>
          {group.translationText}
          {group.translationBackgroundVocals ? ` ${group.translationBackgroundVocals}` : ''}
        </Text>
      )}
    </View>
  );
});

// --- A line of the list -----------------------------------------------------------------------

type LineState = 'past' | 'active' | 'next';

interface RowProps {
  group: LyricGroup;
  state: LineState;
  /** Lines between this one and the active one (0 for the active one) */
  distance: number;
  synced: boolean;
  position: SharedValue<number>;
  onPress: () => void;
}

const LyricRow = memo(function LyricRow({
  group,
  state,
  distance,
  synced,
  position,
  onPress,
}: RowProps) {
  const alignRight = group.agent === 'v2';

  // Past lines fade away; upcoming ones are blurred; the active one is sharp and fills word by
  // word.
  let sharp = 1;
  let blur = 0;
  let row = 1;
  let scale = 1;
  if (synced && state === 'next') {
    sharp = 0;
    blur = blurOpacity(distance);
    scale = 0.94;
  } else if (synced && state === 'past') {
    row = 0;
    scale = 0.94;
  }

  const sharpValue = useSharedValue(sharp);
  const blurValue = useSharedValue(blur);
  const rowValue = useSharedValue(row);
  const scaleValue = useSharedValue(scale);

  useEffect(() => {
    sharpValue.value = withTiming(sharp, FADE);
    blurValue.value = withTiming(blur, FADE);
    rowValue.value = withTiming(row, FADE);
    scaleValue.value = withTiming(scale, FADE);
  }, [sharp, blur, row, scale, sharpValue, blurValue, rowValue, scaleValue]);

  const rowStyle = useAnimatedStyle(() => ({
    opacity: rowValue.value,
    transform: [{ scale: scaleValue.value }],
  }));
  const sharpStyle = useAnimatedStyle(() => ({ opacity: sharpValue.value }));
  const blurStyle = useAnimatedStyle(() => ({ opacity: blurValue.value }));

  const showBlurred = synced && state !== 'past' && distance <= BLUR_REACH;

  return (
    <Pressable onPress={onPress}>
      <Animated.View
        style={[{ transformOrigin: alignRight ? 'right center' : 'left center' }, rowStyle]}
      >
        <Animated.View style={sharpStyle}>
          <LineContent group={group} live={synced && state === 'active'} position={position} />
        </Animated.View>

        {showBlurred && (
          <Animated.View pointerEvents="none" style={[styles.blurred, blurStyle]}>
            <TextBlurView radius={blurRadius(distance)}>
              <LineContent group={group} live={false} position={position} />
            </TextBlurView>
          </Animated.View>
        )}
      </Animated.View>
    </Pressable>
  );
});

// --- Data -------------------------------------------------------------------------------------

/**
 * Lyrics of the playing track: the library ones (with the copy saved on the device for
 * downloaded songs, so they work offline), or LRCLIB for catalog tracks.
 */
function useTrackLyrics(track: MusicTrack): {
  lyrics: LyricsLine[] | undefined;
  isLoading: boolean;
} {
  const catalog = isCatalogTrack(track);
  const offline = useMemo(
    () => (catalog ? null : offlineDb.getLyrics(track.id)),
    [catalog, track.id],
  );
  const library = useGetSongLyrics<LyricsLine[]>(track.id, {
    enabled: !catalog && !offline,
    initialData: offline ?? undefined,
  });
  const external = useCatalogLyrics(track.catalogId ?? '', {
    enabled: catalog && !!track.catalogId,
  });
  const query = catalog ? external : library;
  return { lyrics: query.data ?? offline ?? undefined, isLoading: query.isLoading && !offline };
}

// --- Pronunciation / translation menu ---------------------------------------------------------

function OptionsMenu({
  hasPronunciation,
  hasTranslation,
}: {
  hasPronunciation: boolean;
  hasTranslation: boolean;
}) {
  const [open, setOpen] = useState(false);
  const showPronunciation = useSettingsStore((state) => state.showLyricsPronunciation);
  const showTranslation = useSettingsStore((state) => state.showLyricsTranslation);
  const update = useSettingsStore((state) => state.update);

  if (!hasPronunciation && !hasTranslation) return null;

  const toggle = (patch: Parameters<typeof update>[0]) => {
    void Haptics.selectionAsync();
    update(patch);
    setOpen(false);
  };

  return (
    <>
      {open && <Pressable style={StyleSheet.absoluteFill} onPress={() => setOpen(false)} />}

      {open && (
        <Animated.View
          entering={FadeIn.duration(160)}
          exiting={FadeOut.duration(120)}
          style={styles.menuAnchor}
        >
          <BlurView tint="systemChromeMaterialDark" intensity={90} style={styles.menu}>
            {hasPronunciation && (
              <Pressable
                onPress={() => toggle({ showLyricsPronunciation: !showPronunciation })}
                style={({ pressed }) => [styles.menuItem, pressed && styles.menuItemPressed]}
              >
                <SymbolView name="textformat.abc" size={18} tintColor="white" />
                <Text style={styles.menuLabel}>
                  {showPronunciation ? 'Ocultar pronunciación' : 'Mostrar pronunciación'}
                </Text>
              </Pressable>
            )}
            {hasTranslation && (
              <Pressable
                onPress={() => toggle({ showLyricsTranslation: !showTranslation })}
                style={({ pressed }) => [styles.menuItem, pressed && styles.menuItemPressed]}
              >
                <SymbolView name="character.bubble" size={18} tintColor="white" />
                <Text style={styles.menuLabel}>
                  {showTranslation ? 'Ocultar traducción' : 'Mostrar traducción'}
                </Text>
              </Pressable>
            )}
          </BlurView>
        </Animated.View>
      )}

      <Pressable
        accessibilityLabel="Opciones de la letra"
        onPress={() => {
          void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          setOpen((current) => !current);
        }}
        style={styles.optionsButton}
      >
        <BlurView tint="systemChromeMaterialDark" intensity={70} style={styles.optionsBlur}>
          <SymbolView name="translate" size={20} tintColor="white" />
        </BlurView>
      </Pressable>
    </>
  );
}

// --- View -------------------------------------------------------------------------------------

export function LyricsView({ track }: { track: MusicTrack }) {
  const showTranslation = useSettingsStore((state) => state.showLyricsTranslation);
  const showPronunciation = useSettingsStore((state) => state.showLyricsPronunciation);
  const { lyrics, isLoading } = useTrackLyrics(track);

  const hasPronunciation = useMemo(
    () =>
      !!lyrics?.some(
        (line) => !!line.words?.pronunciation?.length || !!line.plainText?.pronunciation,
      ),
    [lyrics],
  );
  const hasTranslation = useMemo(() => !!lyrics?.some((line) => !!line.translation), [lyrics]);

  const groups = useMemo(
    () => (lyrics ? buildLyricGroups(lyrics, { showTranslation, showPronunciation }) : []),
    [lyrics, showTranslation, showPronunciation],
  );
  const isSynced = groups.some((group) => group.time > 0);
  const { position, activeIndex } = useLyricsClock(groups, isSynced);

  const scrollRef = useAnimatedRef<Animated.ScrollView>();
  const scrollY = useSharedValue(0);
  const currentY = useSharedValue(0);
  const offsets = useRef<number[]>([]);
  const manualUntil = useRef(0);
  const placed = useRef(false);
  const [viewportHeight, setViewportHeight] = useState(0);
  const [layoutVersion, setLayoutVersion] = useState(0);

  const onScroll = useAnimatedScrollHandler({
    onScroll: (event) => {
      currentY.value = event.contentOffset.y;
    },
    onBeginDrag: () => {
      cancelAnimation(scrollY);
    },
  });

  // Our own animation drives the scroll position (with a custom easing)
  useAnimatedReaction(
    () => scrollY.value,
    (value, previous) => {
      if (previous !== null) scrollTo(scrollRef, 0, value, false);
    },
  );

  // biome-ignore lint/correctness/useExhaustiveDependencies: layoutVersion re-places the line after the list changes size
  useEffect(() => {
    if (activeIndex < 0 || viewportHeight === 0 || Date.now() < manualUntil.current) return;
    const y = offsets.current[activeIndex];
    if (y === undefined) return;
    const target = Math.max(y - viewportHeight * ACTIVE_LINE_ANCHOR, 0);

    if (!placed.current) {
      // First time: go straight to the line, no animation
      placed.current = true;
      scrollY.value = currentY.value;
      scrollY.value = target;
      return;
    }
    scrollY.value = currentY.value;
    scrollY.value = withTiming(target, { duration: SCROLL_DURATION_MS, easing: SCROLL_EASING });
  }, [activeIndex, viewportHeight, layoutVersion, scrollY, currentY]);

  if (isLoading) return <ActivityIndicator color="white" style={styles.loading} />;
  if (groups.length === 0) {
    return (
      <View style={styles.empty}>
        <Text style={styles.emptyText}>No hay letra para esta canción</Text>
      </View>
    );
  }

  return (
    <View
      style={styles.root}
      onLayout={(event) => setViewportHeight(event.nativeEvent.layout.height)}
    >
      <FadeEdgeView fadeHeight={96} style={styles.root}>
        <Animated.ScrollView
          ref={scrollRef}
          style={styles.scroll}
          contentContainerStyle={[styles.content, { paddingBottom: viewportHeight }]}
          showsVerticalScrollIndicator={false}
          scrollEventThrottle={16}
          onScroll={onScroll}
          onScrollBeginDrag={() => {
            manualUntil.current = Date.now() + MANUAL_SCROLL_PAUSE_MS;
          }}
        >
          <View style={styles.list} onLayout={() => setLayoutVersion((version) => version + 1)}>
            {groups.map((group, index) => (
              <View
                key={`${group.time}-${index}`}
                onLayout={(event) => {
                  offsets.current[index] = event.nativeEvent.layout.y;
                }}
              >
                <LyricRow
                  group={group}
                  synced={isSynced}
                  state={index === activeIndex ? 'active' : index < activeIndex ? 'past' : 'next'}
                  distance={Math.max(0, index - Math.max(activeIndex, 0))}
                  position={position}
                  onPress={() => {
                    if (!isSynced) return;
                    manualUntil.current = 0;
                    void player.seek(group.time * 1000);
                  }}
                />
              </View>
            ))}
          </View>
        </Animated.ScrollView>
      </FadeEdgeView>

      <OptionsMenu hasPronunciation={hasPronunciation} hasTranslation={hasTranslation} />
    </View>
  );
}

const styles = StyleSheet.create({
  // Wider than the column, so the blur of the lines is not cut at the edges of the list
  root: {
    flex: 1,
    marginHorizontal: -BLEED,
  },
  scroll: {
    flex: 1,
  },
  content: {
    paddingTop: 8,
  },
  list: {
    gap: 26,
    paddingHorizontal: BLEED,
  },
  loading: {
    flex: 1,
  },
  empty: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyText: {
    fontSize: 17,
    color: 'rgba(255,255,255,0.6)',
  },
  // Same margin on both sides, so the lines are not stuck to the left edge
  group: {
    gap: 6,
    paddingHorizontal: LINE_MARGIN,
    alignItems: 'flex-start',
  },
  groupRight: {
    alignItems: 'flex-end',
  },
  words: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  alignedWords: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'flex-end',
    columnGap: 10,
    rowGap: 8,
  },
  wordsRight: {
    justifyContent: 'flex-end',
  },
  column: {
    alignItems: 'center',
  },
  row: {
    flexDirection: 'row',
  },
  blurred: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
  },
  clip: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    overflow: 'hidden',
  },
  clipText: {
    position: 'absolute',
    top: 0,
    left: 0,
  },
  dim: {
    color: `rgba(255,255,255,${DIMMED})`,
  },
  lit: {
    color: 'white',
  },
  original: {
    fontSize: 30,
    lineHeight: 38,
    fontWeight: '800',
  },
  pronunciation: {
    fontSize: 16,
    lineHeight: 20,
    fontWeight: '600',
  },
  secondary: {
    fontSize: 18,
    lineHeight: 23,
    fontWeight: '600',
  },
  textRight: {
    textAlign: 'right',
  },
  backgroundText: {
    fontSize: 20,
    lineHeight: 26,
    fontWeight: '700',
  },
  translation: {
    fontSize: 18,
    lineHeight: 23,
    fontWeight: '600',
    opacity: 0.75,
  },
  optionsButton: {
    position: 'absolute',
    left: BLEED,
    bottom: 4,
    width: 44,
    height: 44,
    borderRadius: 22,
    overflow: 'hidden',
  },
  optionsBlur: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuAnchor: {
    position: 'absolute',
    left: BLEED,
    bottom: 56,
  },
  menu: {
    borderRadius: 16,
    overflow: 'hidden',
    paddingVertical: 6,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    minWidth: 240,
  },
  menuItemPressed: {
    backgroundColor: 'rgba(255,255,255,0.12)',
  },
  menuLabel: {
    fontSize: 16,
    fontWeight: '500',
    color: 'white',
  },
});
