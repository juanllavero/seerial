import { useCatalogLyrics, useGetSongLyrics } from '@seerial/api';
import {
  type AlignedPair,
  buildLineCenters,
  buildLyricGroups,
  EMPHASIS_MIN_SWELL_MS,
  EMPHASIS_SCALE,
  EMPHASIS_WAVE_SPAN,
  getEmphasizedSyllables,
  getGroupHeightWeight,
  getLineDelayMs,
  getLineOpacity,
  getLineRole,
  groupAlignedPairsIntoWords,
  LINE_APPEARANCE,
  LINE_MOVE_EASING,
  type LineLength,
  type LineMotion,
  type LineRole,
  type LyricDisplayLine,
  type LyricGroup,
  type LyricSegment,
  type LyricsLine,
  type MusicTrack,
  RISE_DURATION_FACTOR,
  RISE_EASING,
  RISE_MAX_DURATION_MS,
  RISE_MIN_DURATION_MS,
  RISE_OFFSET_UNITS,
  SECONDARY_TEXT_COLOR,
  splitLetters,
  UNMEASURED_LINE_UNITS_PER_WEIGHT,
} from '@seerial/domain';
import { BlurView } from 'expo-blur';
import * as Haptics from 'expo-haptics';
import { SymbolView } from 'expo-symbols';
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  PanResponder,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  FadeOut,
  type SharedValue,
  useAnimatedStyle,
  useSharedValue,
  withDecay,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import { isCatalogTrack } from '@/shared/catalog/catalog-tracks';
import { offlineDb } from '@/shared/offline/offline-db';
import { player } from '@/shared/player/player-controller';
import { useSettingsStore } from '@/shared/settings/settings-store';
import { FadeEdgeView, TextBlurView } from '../../../modules/seerial-player';
import { useLyricsClock } from './use-lyrics-clock';
import { useLineHeights, useLineMotion } from './use-lyrics-motion';

/** Opacity of the part of a word that has not been sung yet */
const DIMMED = 0.3;
/** Room on each side of the lines for the blur to spread into */
const BLEED = 20;
/** Space between the lines and the sides of the lyrics */
const LINE_MARGIN = 24;
/** Opacity of the lines that are not the current one while the user browses the lyrics */
const BROWSE_OPACITY = 0.55;
/** Time without touching after the user scrolls, before the lyrics go back to the current line */
const BROWSE_RESUME_MS = 4000;
/** Lines stay rendered this long after the browsing ends, while they glide back */
const BROWSE_LINGER_MS = 900;
const BROWSE_EDGE = 8;
const BROWSE_BOTTOM_ROOM = 120;

// The layout and the motion of the lines are the ones of the desktop and web clients (see
// `lyrics-motion` in @seerial/domain). Distances there are in units: here a unit is the dp that make
// the original lyrics (6.5 units in the desktop client) as big as they are on this screen.
const ORIGINAL_FONT_SIZE = 30;
const UNIT = ORIGINAL_FONT_SIZE / 6.5;

const MOVE_EASING = Easing.bezier(...LINE_MOVE_EASING);
/** CSS `ease-out`, as the desktop and web fades and rises */
const EASE_OUT = Easing.bezier(...RISE_EASING);
const RISE_OFFSET_DP = RISE_OFFSET_UNITS * UNIT;
const riseCurve = Easing.bezierFn(...RISE_EASING);

/** dp of a length given in units (settings) and dp (measured heights) */
function toDp(length: LineLength) {
  return length.units * UNIT + length.px;
}

// --- Words ------------------------------------------------------------------------------------

/**
 * A word of a synced line, lit up from left to right while it is sung (like desktop). The original
 * lyrics also rise from a little below into their place while they fill, slower than the fill, and
 * the rise goes on even when the line has already passed.
 */
const LiveSegment = memo(function LiveSegment({
  segment,
  position,
  textStyle,
  isOriginal,
  swell = false,
}: {
  segment: LyricSegment;
  position: SharedValue<number>;
  textStyle: object;
  isOriginal: boolean;
  /** The piece is a letter of an emphasized word: it swells a little when it is sung */
  swell?: boolean;
}) {
  const [width, setWidth] = useState(0);
  const start = segment.startTime;
  const end = Math.max(segment.endTime ?? start + 0.3, start + 0.12);
  const fillMs = Math.max((end - start) * 1000, 150);
  const riseMs = Math.min(
    Math.max(fillMs * RISE_DURATION_FACTOR, RISE_MIN_DURATION_MS),
    RISE_MAX_DURATION_MS,
  );

  const clip = useAnimatedStyle(() => {
    const progress = (position.value - start) / (end - start);
    return { width: width * Math.min(1, Math.max(0, progress)) };
  });

  const rise = useAnimatedStyle(() => {
    if (!isOriginal) return {};
    const progress = Math.min(1, Math.max(0, ((position.value - start) * 1000) / riseMs));
    const translateY = RISE_OFFSET_DP * (1 - riseCurve(progress));
    if (!swell) return { transform: [{ translateY }] };

    // As slow or fast as the letter fills
    const swellSec = Math.max((end - start) * EMPHASIS_WAVE_SPAN, EMPHASIS_MIN_SWELL_MS / 1000);
    const wave = (position.value - start) / swellSec;
    // A squared sine: it starts and ends gently
    const scale =
      wave > 0 && wave < 1 ? 1 + (EMPHASIS_SCALE - 1) * Math.sin(Math.PI * wave) ** 2 : 1;
    return { transform: [{ translateY }, { scale }] };
  });

  return (
    <Animated.View style={rise}>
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
          style={[
            textStyle,
            isOriginal ? styles.lit : styles.litSecondary,
            styles.clipText,
            { width: width + 4 },
          ]}
        >
          {segment.text}
        </Text>
      </Animated.View>
    </Animated.View>
  );
});

function Segments({
  segments,
  textStyle,
  live,
  position,
  isOriginal,
  emphasized,
}: {
  segments: LyricSegment[];
  textStyle: object;
  live: boolean;
  position: SharedValue<number>;
  isOriginal: boolean;
  /** Which pieces swell letter by letter, by index (see `getEmphasizedSyllables`) */
  emphasized?: boolean[];
}) {
  return segments.map((segment, index) =>
    live && emphasized?.[index] && isOriginal ? (
      splitLetters(segment.text).map((letter, letterIndex, letters) => {
        const end = Math.max(segment.endTime ?? segment.startTime + 0.3, segment.startTime + 0.12);
        const step = (end - segment.startTime) / letters.length;
        const start = segment.startTime + letterIndex * step;
        return (
          <LiveSegment
            key={`${segment.startTime}-${index}-${letterIndex}`}
            segment={{ text: letter, startTime: start, endTime: start + step }}
            position={position}
            textStyle={textStyle}
            isOriginal
            swell
          />
        );
      })
    ) : live ? (
      <LiveSegment
        key={`${segment.startTime}-${index}`}
        segment={segment}
        position={position}
        textStyle={textStyle}
        isOriginal={isOriginal}
      />
    ) : (
      <Text
        key={`${segment.startTime}-${index}`}
        style={[textStyle, isOriginal ? styles.lit : styles.litSecondary]}
      >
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
                    isOriginal
                    emphasized={getEmphasizedSyllables(origSegments)}
                  />
                </View>
                <View style={styles.row}>
                  <Segments
                    segments={pronSegments}
                    textStyle={styles.pronunciation}
                    live={live}
                    position={position}
                    isOriginal={false}
                  />
                </View>
              </View>
            );
          })}
        </View>
      )}

      {rest.map((line, offset) => {
        const lineIndex = offset + restOffset;
        const isOriginal = lineIndex === 0;
        const textStyle = isOriginal ? styles.original : styles.secondary;
        if (!line.isEnhanced || line.segments.length === 0) {
          return (
            <Text
              key={`${lineIndex}-${line.text}`}
              style={[
                textStyle,
                isOriginal ? styles.lit : styles.litSecondary,
                alignRight && styles.textRight,
              ]}
            >
              {line.text}
            </Text>
          );
        }
        return (
          <View key={`${lineIndex}-${line.text}`} style={[styles.words, rowAlign]}>
            {groupSegmentsIntoWords(line.segments).map((word) => (
              <View key={`${word[0].startTime}-${word[0].text}`} style={styles.row}>
                <Segments
                  segments={word}
                  textStyle={textStyle}
                  live={live}
                  position={position}
                  isOriginal={isOriginal}
                  emphasized={isOriginal ? getEmphasizedSyllables(word) : undefined}
                />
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
                isOriginal
              />
            </View>
          ))}
        </View>
      )}

      {!!group.translationText && (
        <Text style={[styles.translation, styles.litSecondary, alignRight && styles.textRight]}>
          {group.translationText}
          {group.translationBackgroundVocals ? ` ${group.translationBackgroundVocals}` : ''}
        </Text>
      )}
    </View>
  );
});

// --- A line of the list -----------------------------------------------------------------------

interface StageLineProps {
  group: LyricGroup;
  index: number;
  role: LineRole;
  /** Opacity of the line for its role (the same as in the desktop client) */
  opacity: number;
  /** Where the top of the line goes (dp from the top of the lyrics) */
  y: number;
  motion: LineMotion;
  delayMs: number;
  position: SharedValue<number>;
  /** Scroll of the user (dp), added to the position of every line */
  offset: SharedValue<number>;
  /** The user is browsing: every line is readable, and the lines do not move with the song */
  browsing: boolean;
  onHeight: (index: number, height: number) => void;
  onPress: () => void;
}

/**
 * A line of synced lyrics. It is placed with a transform, and when its role changes it moves (and
 * fades) after `delayMs`, so the lines move one after the other without waiting for each other.
 * The current line is sharp; the next ones are blurred (a blurred copy); the one that leaves fades
 * out while it moves up.
 */
const StageLine = memo(function StageLine({
  group,
  index,
  role,
  opacity,
  y,
  motion,
  delayMs,
  position,
  offset,
  browsing,
  onHeight,
  onPress,
}: StageLineProps) {
  const isCurrent = role === 'current';
  const sharpTarget = isCurrent ? 1 : browsing ? BROWSE_OPACITY : 0;
  const isUpcoming = role === 'next' || role === 'second' || role === 'waiting';
  const blurTarget = isUpcoming && !browsing ? opacity : 0;

  const yValue = useSharedValue(y);
  const sharpValue = useSharedValue(motion.isReady ? sharpTarget : 0);
  const blurValue = useSharedValue(motion.isReady ? blurTarget : 0);

  useEffect(() => {
    if (!motion.isReady) {
      // Until the lines are measured they wait, invisible and still
      yValue.value = y;
      sharpValue.value = 0;
      blurValue.value = 0;
      return;
    }

    const fade = { duration: motion.fadeMs, easing: EASE_OUT };
    yValue.value = withDelay(
      delayMs,
      withTiming(y, { duration: motion.moveMs, easing: MOVE_EASING }),
    );
    sharpValue.value = withDelay(delayMs, withTiming(sharpTarget, fade));
    blurValue.value = withDelay(delayMs, withTiming(blurTarget, fade));
  }, [motion, y, delayMs, sharpTarget, blurTarget, yValue, sharpValue, blurValue]);

  const moveStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: yValue.value + offset.value }],
  }));
  const sharpStyle = useAnimatedStyle(() => ({ opacity: sharpValue.value }));
  const blurStyle = useAnimatedStyle(() => ({ opacity: blurValue.value }));

  const { blurPx, zIndex } = LINE_APPEARANCE[role];
  // The line that leaves (and the current one) are still drawn sharp while they fade
  const live = role === 'current' || role === 'previous';
  // The blurred copy is there for the lines that are waiting, and for the current one while it
  // fades out (when it becomes the current line, the blurred copy fades out as the sharp one comes in)
  const hasBlurredCopy = isUpcoming || role === 'current';

  return (
    <Animated.View style={[styles.stageLine, { zIndex }, moveStyle]}>
      <Pressable onPress={onPress}>
        <View onLayout={(event) => onHeight(index, Math.round(event.nativeEvent.layout.height))}>
          <Animated.View style={sharpStyle}>
            <LineContent group={group} live={live} position={position} />
          </Animated.View>

          {hasBlurredCopy && (
            <Animated.View pointerEvents="none" style={[styles.blurred, blurStyle]}>
              <TextBlurView radius={blurPx || LINE_APPEARANCE.next.blurPx}>
                <LineContent group={group} live={false} position={position} />
              </TextBlurView>
            </Animated.View>
          )}
        </View>
      </Pressable>
    </Animated.View>
  );
});

/**
 * Synced lyrics: the current line is centered, the others hang above and below it. The user can
 * scroll them (every line is then rendered and the layout stops following the song), tap a line to
 * seek to it, and if they leave them alone they glide back to the current line.
 */
function SyncedLyrics({
  lyrics,
  groups,
  activeIndex,
  position,
  viewportHeight,
}: {
  lyrics: LyricsLine[];
  groups: LyricGroup[];
  activeIndex: number;
  position: SharedValue<number>;
  viewportHeight: number;
}) {
  const { lineHeights, reportHeights } = useLineHeights(groups);
  const { motion, firstRenderedLine, lastRenderedLine } = useLineMotion(
    lyrics,
    groups.length,
    activeIndex,
    lineHeights,
  );

  const offset = useSharedValue(0);
  const [browsing, setBrowsing] = useState(false);
  const [wide, setWide] = useState(false);
  // The line the layout hangs from while browsing, so the lines stay still as the song goes on
  const [frozenIndex, setFrozenIndex] = useState(activeIndex);
  const resumeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lingerTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const bounds = useRef({ min: 0, max: 0 });
  const startOffset = useRef(0);
  const browsingRef = useRef(false);
  const activeRef = useRef(activeIndex);
  browsingRef.current = browsing;
  activeRef.current = activeIndex;

  const clearTimers = useCallback(() => {
    if (resumeTimer.current) clearTimeout(resumeTimer.current);
    if (lingerTimer.current) clearTimeout(lingerTimer.current);
    resumeTimer.current = null;
    lingerTimer.current = null;
  }, []);

  const resume = useCallback(() => {
    if (resumeTimer.current) clearTimeout(resumeTimer.current);
    resumeTimer.current = null;
    setBrowsing(false);
    offset.value = withTiming(0, { duration: 450, easing: MOVE_EASING });
    if (lingerTimer.current) clearTimeout(lingerTimer.current);
    lingerTimer.current = setTimeout(() => setWide(false), BROWSE_LINGER_MS);
  }, [offset]);

  const scheduleResume = useCallback(() => {
    if (resumeTimer.current) clearTimeout(resumeTimer.current);
    resumeTimer.current = setTimeout(resume, BROWSE_RESUME_MS);
  }, [resume]);

  useEffect(() => clearTimers, [clearTimers]);

  const responder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, gesture) =>
          Math.abs(gesture.dy) > 6 && Math.abs(gesture.dy) > Math.abs(gesture.dx),
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: () => {
          clearTimers();
          // Assigning the current value stops a glide that is still going
          const current = offset.value;
          offset.value = current;
          startOffset.current = current;
          setFrozenIndex((previous) => (browsingRef.current ? previous : activeRef.current));
          browsingRef.current = true;
          setBrowsing(true);
          setWide(true);
        },
        onPanResponderMove: (_, gesture) => {
          const { min, max } = bounds.current;
          offset.value = Math.min(max, Math.max(min, startOffset.current + gesture.dy));
        },
        onPanResponderRelease: (_, gesture) => {
          const { min, max } = bounds.current;
          offset.value = withDecay({ velocity: gesture.vy * 1000, clamp: [min, max] });
          scheduleResume();
        },
        onPanResponderTerminate: () => scheduleResume(),
      }),
    [offset, clearTimers, scheduleResume],
  );
  const anchor = browsing ? frozenIndex : activeIndex;
  const first = wide ? 0 : firstRenderedLine;
  const last = wide ? groups.length - 1 : lastRenderedLine;

  const centers = useMemo(
    () => buildLineCenters(groups, anchor, lineHeights, first, last),
    [groups, anchor, lineHeights, first, last],
  );

  const heightOf = (index: number) =>
    lineHeights[index] ??
    getGroupHeightWeight(groups[index]) * UNMEASURED_LINE_UNITS_PER_WEIGHT * UNIT;

  // How far the user can scroll: from the first line at the top to the last one near the bottom
  const firstCenter = centers[0];
  const lastCenter = centers[groups.length - 1];
  if (firstCenter && lastCenter) {
    const top = viewportHeight / 2 + toDp(firstCenter) - heightOf(0) / 2;
    const bottom = viewportHeight / 2 + toDp(lastCenter) + heightOf(groups.length - 1) / 2;
    bounds.current = {
      min: Math.min(0, viewportHeight - BROWSE_BOTTOM_ROOM - bottom),
      max: Math.max(0, BROWSE_EDGE - top),
    };
  } else {
    bounds.current = { min: -Infinity, max: Infinity };
  }

  const lines = [];
  for (let index = first; index <= last; index += 1) {
    const group = groups[index];
    const center = centers[index];
    if (!group || !center) continue;

    const role = getLineRole(index, activeIndex);
    const height = heightOf(index);

    lines.push(
      <StageLine
        key={`${group.time}-${index}`}
        group={group}
        index={index}
        role={role}
        opacity={getLineOpacity(role, activeIndex)}
        y={viewportHeight / 2 + toDp(center) - height / 2}
        motion={motion}
        delayMs={browsing ? 0 : getLineDelayMs(role, index, activeIndex, motion.staggerMs)}
        position={position}
        offset={offset}
        browsing={browsing}
        onHeight={(lineIndex, lineHeight) =>
          reportHeights([{ index: lineIndex, height: lineHeight }])
        }
        onPress={() => {
          void player.seek(group.time * 1000);
          if (browsingRef.current) resume();
        }}
      />,
    );
  }

  // Clipped, so the lines that are out of the lyrics (above or below) do not take the touches
  return (
    <View style={styles.stage} {...responder.panHandlers}>
      {lines}
    </View>
  );
}

/** Lyrics without timing: a plain list to read (and scroll) */
function PlainLyrics({
  groups,
  position,
}: {
  groups: LyricGroup[];
  position: SharedValue<number>;
}) {
  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.plainContent}
      showsVerticalScrollIndicator={false}
    >
      {groups.map((group, index) => (
        <LineContent
          key={`${group.time}-${index}`}
          group={group}
          live={false}
          position={position}
        />
      ))}
    </ScrollView>
  );
}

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

const NO_LYRICS: LyricsLine[] = [];

export function LyricsView({ track }: { track: MusicTrack }) {
  const showTranslation = useSettingsStore((state) => state.showLyricsTranslation);
  const showPronunciation = useSettingsStore((state) => state.showLyricsPronunciation);
  const { lyrics, isLoading } = useTrackLyrics(track);
  const [viewportHeight, setViewportHeight] = useState(0);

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
        {isSynced ? (
          viewportHeight > 0 && (
            <SyncedLyrics
              lyrics={lyrics ?? NO_LYRICS}
              groups={groups}
              activeIndex={activeIndex}
              position={position}
              viewportHeight={viewportHeight}
            />
          )
        ) : (
          <PlainLyrics groups={groups} position={position} />
        )}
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
    overflow: 'hidden',
  },
  scroll: {
    flex: 1,
  },
  stage: {
    ...StyleSheet.absoluteFill,
    overflow: 'hidden',
  },
  // Lines of the stage: each one is placed with a transform from the top
  stageLine: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    paddingHorizontal: BLEED,
  },
  plainContent: {
    paddingHorizontal: BLEED,
    paddingTop: 8,
    paddingBottom: 120,
    gap: 26,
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
  // Pronunciation and translation are a little less white than the original lyrics
  litSecondary: {
    color: SECONDARY_TEXT_COLOR,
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
