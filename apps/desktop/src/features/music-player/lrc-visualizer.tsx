import type { LyricsLine } from '@seerial/domain';
import { useMusicStore } from '@seerial/stores';
import type { CSSProperties, WheelEvent } from 'react';
import { memo, useCallback, useEffect, useMemo, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { shallow } from 'zustand/shallow';
import {
  type AlignedPair,
  buildLyricGroups,
  groupAlignedPairsIntoWords,
  type LyricDisplayLine,
  type LyricGroup,
  type LyricSegment,
} from '@/features/music-player/lyrics-utils';
import Loading from '@/shared/components/loading';
import FlexBox from '@/shared/components/ui/flex-box';

interface LRCVisualizerProps {
  lyrics: LyricsLine[];
  isLoading: boolean;
  showPronunciation: boolean;
  showTranslation: boolean;
}

interface LyricsLineState {
  containerClass: string;
  textClass: string;
  groupClass: string;
  isCurrentLine: boolean;
  style: CSSProperties;
}

/**
 * Where the top of the line that follows the current one starts, always: a bit above the timeline.
 * The current line is centered, but it never reaches below `CURRENT_LINE_GAP_VH` above this point
 * (a tall line grows upwards), so it cannot overlap the next one.
 */
const NEXT_LINE_TOP_VH = 74;
const CURRENT_LINE_GAP_VH = 3;
/** The top of the current line never goes above this, however tall it is */
const CURRENT_LINE_MIN_TOP_VH = 3;
/** Estimated height of a line (per unit of weight) and space between them, for those after the next */
const UPCOMING_LINE_HEIGHT_VH_PER_WEIGHT = 6;
const UPCOMING_LINE_GAP_VH = 2;
const PREVIOUS_LINE_EXIT_OFFSET_VH = 16;
const PAST_LINE_EXIT_OFFSET_VH = 24;

function getGroupHeightWeight(group: LyricGroup) {
  // Count how many text lines this block has (minimum 1, maximum 3)
  const lineCount = group.lines.length;

  // Check if the phrase is very long and likely wraps due to flex-wrap
  const mainLineLength = group.lines[0]?.text.length || 0;
  const isWrapping = mainLineLength > 28; // If more than 28 characters, assume it takes 2 lines

  // Assign a base weight based on the amount of information
  let weight = 1.5; // Original only
  if (lineCount === 2) weight = 1.5; // Original + Romaji
  if (lineCount >= 3) weight = 2.2; // Original + Romaji + extra

  // Aligned pronunciation pair (stacked original + romaji) needs extra room
  if (group.lines[0]?.alignmentTrackWidths) weight += 0.8;

  // Each extra row added outside of `lines` (bg vocals, translation, translated bg vocals)
  if (group.backgroundVocals?.length) weight += 0.2;
  if (group.translationText) weight += 0.3;
  if (group.translationBackgroundVocals) weight += 0.6;
  // If the line is very long, give it extra space so it doesn’t clash with the one below
  if (isWrapping) weight += 0.6;

  return weight;
}

/**
 * Top of each line after the current one, in vh from the top of the lyrics. The next line always
 * starts at `NEXT_LINE_TOP_VH`; the ones after it follow, below.
 */
function buildUpcomingLineOffsets(lyricGroups: LyricGroup[], currentLineIndex: number) {
  const tops = lyricGroups.map(() => 0);
  const anchorIndex = currentLineIndex >= 0 ? currentLineIndex : -1;
  let top = NEXT_LINE_TOP_VH;

  for (let index = anchorIndex + 1; index < lyricGroups.length; index += 1) {
    tops[index] = top;
    top +=
      getGroupHeightWeight(lyricGroups[index]) * UPCOMING_LINE_HEIGHT_VH_PER_WEIGHT +
      UPCOMING_LINE_GAP_VH;
  }

  return tops;
}

function getLyricsLineState(
  index: number,
  currentLineIndex: number,
  upcomingOffsetY: number,
): LyricsLineState {
  const anchorIndex = currentLineIndex >= 0 ? currentLineIndex : -1;
  const relativeIndex = index - anchorIndex;
  const isCurrentLine = currentLineIndex >= 0 && index === currentLineIndex;
  const isPreviousLine = currentLineIndex > 0 && index === currentLineIndex - 1;
  const isPastLine = currentLineIndex >= 0 && index < currentLineIndex;

  // Vertical position (translateY from the top of the lyrics). `%` is the height of the line itself.
  // Upcoming lines hang from their top, so the next one starts at the same height whatever its size.
  let translateY = `${upcomingOffsetY}vh`;
  let opacity = 0;
  let scale = 0.96;
  let blurPx = 0;
  let zIndex = Math.max(1, 20 - Math.abs(relativeIndex));
  let textClass = 'text-neutral-400';
  let groupClass = 'gap-[0.95vh]';

  if (isCurrentLine) {
    // Centered, unless it is so tall that it would reach the next line: then it grows upwards
    translateY = `max(${CURRENT_LINE_MIN_TOP_VH}vh, min(calc(50vh - 50%), calc(${NEXT_LINE_TOP_VH - CURRENT_LINE_GAP_VH}vh - 100%)))`;
    opacity = 1;
    scale = 1;
    blurPx = 0;
    zIndex = 40;
    textClass = 'text-white';
    groupClass = 'gap-0';
  } else if (isPreviousLine) {
    translateY = `calc(50vh - 50% - ${PREVIOUS_LINE_EXIT_OFFSET_VH}vh)`;
    opacity = 0;
    scale = 0.985;
    blurPx = 2;
    zIndex = 30;
    textClass = 'text-neutral-300';
    groupClass = 'gap-[1vh]';
  } else if (isPastLine) {
    translateY = `calc(50vh - 50% - ${PAST_LINE_EXIT_OFFSET_VH}vh)`;
    opacity = 0;
    scale = 0.97;
    blurPx = 4;
    zIndex = 10;
  } else if (relativeIndex === 1) {
    opacity = currentLineIndex < 0 ? 0.42 : 0.5;
    scale = 0.995;
    blurPx = 4;
    zIndex = 25;
    textClass = 'text-neutral-100';
    groupClass = 'gap-[1vh]';
  } else if (relativeIndex === 2) {
    opacity = 0.2;
    scale = 0.985;
    blurPx = 4;
    zIndex = 20;
  } else if (relativeIndex > 2) {
    opacity = 0.06;
    scale = 0.97;
    blurPx = 4;
    zIndex = 5;
  }

  return {
    containerClass:
      'absolute inset-x-0 transition-[transform,opacity,filter] duration-500 ease-out will-change-transform',
    textClass,
    groupClass,
    isCurrentLine,
    style: {
      top: 0,
      opacity,
      zIndex,
      filter: blurPx > 0 ? `blur(${blurPx}px)` : 'none',
      transform: `translate3d(0, ${translateY}, 0) scale(${scale})`,
    },
  };
}

function getLineSizeClass(lineIndex: number) {
  if (lineIndex === 0) {
    return 'text-[6.5vh] font-bold';
  }

  if (lineIndex === 1) {
    return 'text-[2.4vh] font-semibold';
  }

  return 'text-[4vh] font-medium pt-4';
}

interface EnhancedSegmentProps {
  segment: LyricSegment;
  lineSizeClass: string;
  isCurrentLine: boolean;
  isPastLine: boolean;
  // Audio time (seconds) at the moment this line became active
  lineActivationAudioTime: number | null;
  // Wall-clock time (ms) at the moment this line became active
  lineActivationWallTime: number | null;
}

interface GroupRenderState {
  containerClass: string;
  textClass: string;
  groupClass: string;
  style: CSSProperties;
  isCurrentLine: boolean;
  isPastLine: boolean;
  isV2: boolean;
  alignClass: string;
  itemsClass: string;
  containerAlignClass: string;
  segActivationAudioTime: number | null;
  segActivationWallTime: number | null;
}

// Wall-clock-based scheduler: fires CSS animations via setTimeout so they continue
// running even when audio is paused — matching Apple Music behaviour.
// Does NOT receive currentTime, so it never re-renders on audio ticks.
const EnhancedSegment = memo(function EnhancedSegment({
  segment,
  lineSizeClass,
  isCurrentLine,
  isPastLine,
  lineActivationAudioTime,
  lineActivationWallTime,
}: EnhancedSegmentProps) {
  const fillRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = fillRef.current;
    if (!el) return;

    if (isPastLine) {
      el.style.cssText = 'transition: none; width: 100%;';
      return;
    }

    if (!isCurrentLine || lineActivationAudioTime === null || lineActivationWallTime === null) {
      el.style.cssText = 'transition: none; width: 0%;';
      return;
    }

    // Compute audio position right now using wall-clock elapsed since activation.
    // This works even during pause: the wall clock keeps ticking, which is exactly
    // what we want — animations complete regardless of playback state.
    const wallElapsedSec = (Date.now() - lineActivationWallTime) / 1000;
    const audioNow = lineActivationAudioTime + wallElapsedSec;

    const totalDurationSec = segment.endTime ? segment.endTime - segment.startTime : 0.3;
    const totalDurationMs = totalDurationSec * 1000;
    // Enforce a minimum visible duration so fast syllables never look like a snap
    const animationDurationMs = Math.max(totalDurationMs, 150);

    if (audioNow >= (segment.endTime ?? segment.startTime + totalDurationSec)) {
      // Already past — snap to full instantly
      el.style.cssText = 'transition: none; width: 100%;';
      return;
    }

    if (audioNow >= segment.startTime) {
      // Already mid-syllable: snap to current progress, animate the rest
      const elapsed = audioNow - segment.startTime;
      const progress = Math.min(elapsed / totalDurationSec, 1);
      const remainingMs = Math.max((1 - progress) * animationDurationMs, 150);
      const startPct = `${Math.round(progress * 1000) / 10}%`;

      el.style.cssText = `transition: none; width: ${startPct};`;
      requestAnimationFrame(() => {
        el.style.cssText = `transition: width ${remainingMs}ms linear; width: 100%;`;
      });
      return;
    }

    // Syllable hasn't started yet: reset and schedule
    el.style.cssText = 'transition: none; width: 0%;';

    const delayMs = Math.max((segment.startTime - audioNow) * 1000, 0);
    const timerId = setTimeout(() => {
      requestAnimationFrame(() => {
        el.style.cssText = `transition: width ${animationDurationMs}ms linear; width: 100%;`;
      });
    }, delayMs);

    return () => clearTimeout(timerId);
  }, [isCurrentLine, isPastLine, lineActivationAudioTime, lineActivationWallTime, segment]);

  return (
    <span
      // whitespace-pre is key for keeping Asian characters properly aligned
      className={`relative inline-block align-bottom ${lineSizeClass} whitespace-pre`}
    >
      {/* 1. Background layer (dimmed) */}
      <span className={isCurrentLine ? 'text-white/30!' : 'text-white/20'}>{segment.text}</span>

      {/* 2. Fill layer — width driven imperatively via ref */}
      <span
        ref={fillRef}
        className="absolute inset-y-0 left-0 overflow-hidden whitespace-pre text-white will-change-[width]"
        style={{ width: '0%' }}
      >
        {segment.text}
      </span>
    </span>
  );
});

function renderEnhancedSegment(
  segment: LyricSegment,
  lineSizeClass: string,
  isCurrentLine: boolean,
  isPastLine: boolean,
  lineActivationAudioTime: number | null,
  lineActivationWallTime: number | null,
) {
  return (
    <EnhancedSegment
      key={`${segment.startTime}-${segment.text}`}
      segment={segment}
      lineSizeClass={lineSizeClass}
      isCurrentLine={isCurrentLine}
      isPastLine={isPastLine}
      lineActivationAudioTime={lineActivationAudioTime}
      lineActivationWallTime={lineActivationWallTime}
    />
  );
}

const AlignedPronunciationPair = memo(function AlignedPronunciationPair({
  originalLine,
  pronunciationLine,
  isCurrentLine,
  isPastLine,
  lineActivationAudioTime,
  lineActivationWallTime,
  isV2 = false,
}: {
  originalLine: LyricDisplayLine;
  pronunciationLine: LyricDisplayLine;
  isCurrentLine: boolean;
  isPastLine: boolean;
  lineActivationAudioTime: number | null;
  lineActivationWallTime: number | null;
  isV2?: boolean;
}) {
  // 1. Count how many synchronized blocks there are
  const maxIndex = Math.max(
    ...originalLine.segments.map((s) => s.alignmentTrackIndex ?? -1),
    ...pronunciationLine.segments.map((s) => s.alignmentTrackIndex ?? -1),
  );

  // 2. Pair each original segment with its corresponding romaji
  const originalSegmentsByIndex = new Map<number, LyricSegment>();
  for (const segment of originalLine.segments) {
    if (segment.alignmentTrackIndex !== undefined) {
      originalSegmentsByIndex.set(segment.alignmentTrackIndex, segment);
    }
  }

  const pronunciationSegmentsByIndex = new Map<number, LyricSegment>();
  for (const segment of pronunciationLine.segments) {
    if (segment.alignmentTrackIndex !== undefined) {
      pronunciationSegmentsByIndex.set(segment.alignmentTrackIndex, segment);
    }
  }

  const pairedSegments: AlignedPair[] = [];
  for (let i = 0; i <= maxIndex; i++) {
    pairedSegments.push({
      orig: originalSegmentsByIndex.get(i),
      pron: pronunciationSegmentsByIndex.get(i),
    });
  }

  const origSizeClass = getLineSizeClass(0);
  const pronSizeClass = getLineSizeClass(1);

  const renderSegment = (segment: LyricSegment, sizeClass: string) =>
    renderEnhancedSegment(
      segment,
      sizeClass,
      isCurrentLine,
      isPastLine,
      lineActivationAudioTime,
      lineActivationWallTime,
    );

  // Each word is a column: its original text over its whole transliteration ("居る" over "iru"),
  // so neither is split into syllables. flex-wrap breaks the line only between words.
  return (
    <div
      key={`paired-${originalLine.text}`}
      className={`flex max-w-[56dvw] flex-wrap items-end gap-x-[1.6vh] gap-y-[1.5vh] ${isV2 ? 'justify-end' : 'justify-start'}`}
    >
      {groupAlignedPairsIntoWords(pairedSegments.filter((pair) => pair.orig || pair.pron)).map(
        (word, index) => {
          const origSegments = word.flatMap((pair) => (pair.orig ? [pair.orig] : []));
          const pronSegments = word.flatMap((pair) => (pair.pron ? [pair.pron] : []));
          const first = word[0];

          return (
            <div
              key={first.orig?.startTime ?? first.pron?.startTime ?? index}
              className="flex flex-col items-center justify-end whitespace-nowrap"
            >
              <div className="flex items-end pb-[0.2vh]">
                {origSegments.length > 0 ? (
                  origSegments.map((segment) => renderSegment(segment, origSizeClass))
                ) : (
                  <span className={origSizeClass}>&nbsp;</span>
                )}
              </div>
              <div className="flex items-start">
                {pronSegments.length > 0 ? (
                  pronSegments.map((segment) => renderSegment(segment, pronSizeClass))
                ) : (
                  <span className={pronSizeClass}>&nbsp;</span>
                )}
              </div>
            </div>
          );
        },
      )}
    </div>
  );
});

const UNBREAKABLE_SCRIPTS =
  /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}\p{Script=Thai}]/u;
const WORD_CHAR = /[\p{L}\p{M}\p{N}'’]/u;

/** True when two neighbour segments are syllables of the same word and must not be split by a wrap. */
function continuesWord(previous: LyricSegment, next: LyricSegment): boolean {
  const last = Array.from(previous.text).at(-1) ?? ' ';
  const first = Array.from(next.text)[0] ?? ' ';

  return (
    WORD_CHAR.test(last) &&
    WORD_CHAR.test(first) &&
    // CJK and Thai have no spaces: every character is a place where the line may break
    !UNBREAKABLE_SCRIPTS.test(last) &&
    !UNBREAKABLE_SCRIPTS.test(first)
  );
}

/** Groups the syllables of each word so the line wraps between words and never inside one. */
function groupSegmentsIntoWords(segments: LyricSegment[]): LyricSegment[][] {
  const words: LyricSegment[][] = [];

  for (const segment of segments) {
    const current = words.at(-1);
    const previous = current?.at(-1);

    if (current && previous && continuesWord(previous, segment)) {
      current.push(segment);
    } else {
      words.push([segment]);
    }
  }

  return words;
}

// For lines without pronunciation or simple translations
function renderLyricLine(
  line: LyricDisplayLine,
  lineIndex: number,
  textClass: string,
  isCurrentLine: boolean,
  isPastLine: boolean,
  lineActivationAudioTime: number | null,
  lineActivationWallTime: number | null,
  isV2 = false,
) {
  const lineSizeClass = getLineSizeClass(lineIndex);

  if (!line.isEnhanced || line.segments.length === 0) {
    return (
      <span
        key={`${line.text}-${lineIndex}`}
        className={`bg-transparent px-[1vh] leading-[1.2] whitespace-normal wrap-break-word transition-all duration-300 ease-out ${textClass} ${lineSizeClass}`}
      >
        {line.text}
      </span>
    );
  }

  return (
    <div
      key={`${line.text}-${lineIndex}`}
      className={`flex max-w-[56dvw] flex-wrap items-end ${isV2 ? 'justify-end' : 'justify-start'}`}
    >
      {groupSegmentsIntoWords(line.segments).map((word) => (
        <span
          key={`${word[0].startTime}-${word[0].text}`}
          className="inline-flex items-end whitespace-nowrap"
        >
          {word.map((segment) =>
            renderEnhancedSegment(
              segment,
              lineSizeClass,
              isCurrentLine,
              isPastLine,
              lineActivationAudioTime,
              lineActivationWallTime,
            ),
          )}
        </span>
      ))}
    </div>
  );
}

function renderBackgroundVocals(
  segments: LyricSegment[],
  isCurrentLine: boolean,
  isPastLine: boolean,
  lineActivationAudioTime: number | null,
  lineActivationWallTime: number | null,
  isV2 = false,
) {
  const sizeClass = 'text-[3vh] font-medium';
  return (
    <div
      key="bg-vocals"
      className={`flex max-w-[56dvw] flex-wrap items-end opacity-75 ${isV2 ? 'justify-end' : 'justify-start'}`}
    >
      {segments.map((segment) =>
        renderEnhancedSegment(
          segment,
          sizeClass,
          isCurrentLine,
          isPastLine,
          lineActivationAudioTime,
          lineActivationWallTime,
        ),
      )}
    </div>
  );
}

function getGroupKey(group: LyricGroup): string {
  return `${group.time}-${group.lines.map((line) => line.text).join('-')}`;
}

function getGroupRenderState(
  group: LyricGroup,
  index: number,
  currentLineIndex: number,
  upcomingOffsetY: number,
  lineActivationAudioTime: number | null,
  lineActivationWallTime: number | null,
): GroupRenderState {
  const { containerClass, textClass, groupClass, isCurrentLine, style } = getLyricsLineState(
    index,
    currentLineIndex,
    upcomingOffsetY,
  );
  const isPastLine = currentLineIndex >= 0 && index < currentLineIndex;
  const isV2 = group.agent === 'v2';
  const segActivationAudioTime = isCurrentLine ? lineActivationAudioTime : null;
  const segActivationWallTime = isCurrentLine ? lineActivationWallTime : null;

  return {
    containerClass,
    textClass,
    groupClass,
    style,
    isCurrentLine,
    isPastLine,
    isV2,
    alignClass: isV2 ? 'pr-[2dvw] text-right' : 'pl-[2dvw] text-left',
    itemsClass: isV2 ? 'items-end' : 'items-start',
    containerAlignClass: isV2 ? 'ml-auto' : '',
    segActivationAudioTime,
    segActivationWallTime,
  };
}

const GroupMainLines = memo(function GroupMainLines({
  group,
  state,
}: {
  group: LyricGroup;
  state: GroupRenderState;
}) {
  if (group.lines[0]?.alignmentTrackWidths && group.lines[1]?.alignmentTrackWidths) {
    return (
      <>
        <AlignedPronunciationPair
          originalLine={group.lines[0]}
          pronunciationLine={group.lines[1]}
          isCurrentLine={state.isCurrentLine}
          isPastLine={state.isPastLine}
          lineActivationAudioTime={state.segActivationAudioTime}
          lineActivationWallTime={state.segActivationWallTime}
          isV2={state.isV2}
        />
        {group.lines
          .slice(2)
          .map((line, lineIndex) =>
            renderLyricLine(
              line,
              lineIndex + 2,
              state.textClass,
              state.isCurrentLine,
              state.isPastLine,
              state.segActivationAudioTime,
              state.segActivationWallTime,
              state.isV2,
            ),
          )}
      </>
    );
  }

  return (
    <>
      {group.lines.map((line, lineIndex) =>
        renderLyricLine(
          line,
          lineIndex,
          state.textClass,
          state.isCurrentLine,
          state.isPastLine,
          state.segActivationAudioTime,
          state.segActivationWallTime,
          state.isV2,
        ),
      )}
    </>
  );
});

const GroupOptionalRows = memo(function GroupOptionalRows({
  group,
  state,
}: {
  group: LyricGroup;
  state: GroupRenderState;
}) {
  return (
    <>
      {!!group.backgroundVocals?.length &&
        renderBackgroundVocals(
          group.backgroundVocals,
          state.isCurrentLine,
          state.isPastLine,
          state.segActivationAudioTime,
          state.segActivationWallTime,
          state.isV2,
        )}
      {!!group.translationText && (
        <span
          key="translation"
          className={`bg-transparent px-[1vh] leading-[1.3] whitespace-normal wrap-break-word transition-all duration-300 ease-out ${state.textClass} ${getLineSizeClass(2)}`}
        >
          {group.translationText}
        </span>
      )}
      {!!group.translationBackgroundVocals && (
        <span
          key="translation-bg-vocals"
          className={`bg-transparent px-[1vh] leading-normal whitespace-normal wrap-break-word opacity-75 transition-all duration-300 ease-out ${state.textClass} ${getLineSizeClass(2)}`}
        >
          {group.translationBackgroundVocals}
        </span>
      )}
    </>
  );
});

function renderLyricGroupItem(
  group: LyricGroup,
  index: number,
  currentLineIndex: number,
  upcomingOffsetY: number,
  lineActivationAudioTime: number | null,
  lineActivationWallTime: number | null,
) {
  const state = getGroupRenderState(
    group,
    index,
    currentLineIndex,
    upcomingOffsetY,
    lineActivationAudioTime,
    lineActivationWallTime,
  );

  return (
    <div
      key={getGroupKey(group)}
      data-line-index={index}
      className={`${state.alignClass} transition-[max-height,opacity,transform,filter,margin] duration-500 ease-out ${state.containerClass}`}
      style={state.style}
    >
      <div
        className={`flex max-w-[56dvw] flex-col ${state.itemsClass} ${state.groupClass} ${state.containerAlignClass}`}
      >
        <GroupMainLines group={group} state={state} />
        <GroupOptionalRows group={group} state={state} />
      </div>
    </div>
  );
}

function LRCVisualizer({
  lyrics,
  isLoading,
  showPronunciation,
  showTranslation,
}: LRCVisualizerProps) {
  const { t } = useTranslation();
  const { realAudioTime } = useMusicStore(
    (state) => ({
      realAudioTime: state.currentTime,
    }),
    shallow,
  );

  const WHISPER_OFFSET = 0.25;
  const currentTime = realAudioTime + WHISPER_OFFSET;

  const lyricGroups = useMemo(
    () =>
      buildLyricGroups(lyrics, {
        showPronunciation,
        showTranslation,
      }),
    [lyrics, showTranslation, showPronunciation],
  );

  const currentLineIndex = useMemo(() => {
    for (let index = lyricGroups.length - 1; index >= 0; index -= 1) {
      if (currentTime >= lyricGroups[index].time) {
        return index;
      }
    }

    return -1;
  }, [currentTime, lyricGroups]);

  // Capture the audio time and wall-clock time the moment a new line becomes active.
  // This snapshot is passed to segments so they can schedule animations via setTimeout,
  // making them independent of React renders and playback state (pausing included).
  const prevLineIndexRef = useRef(-2);
  const prevAudioTimeRef = useRef(currentTime);
  const lineActivationRef = useRef<{
    audioTime: number;
    wallTime: number;
  } | null>(null);

  // Detect seek: if audio time jumped by more than 0.5s in a single render tick
  const isSeeked = Math.abs(currentTime - prevAudioTimeRef.current) > 0.5;
  prevAudioTimeRef.current = currentTime;

  if (prevLineIndexRef.current !== currentLineIndex || isSeeked) {
    prevLineIndexRef.current = currentLineIndex;
    lineActivationRef.current =
      currentLineIndex >= 0 ? { audioTime: currentTime, wallTime: Date.now() } : null;
  }

  const lineActivationAudioTime = lineActivationRef.current?.audioTime ?? null;
  const lineActivationWallTime = lineActivationRef.current?.wallTime ?? null;

  const upcomingLineOffsets = useMemo(
    () => buildUpcomingLineOffsets(lyricGroups, currentLineIndex),
    [currentLineIndex, lyricGroups],
  );

  const handleWheel = useCallback((event: WheelEvent<HTMLDivElement>) => {
    event.preventDefault();
  }, []);

  if (isLoading) {
    return (
      <FlexBox width="100%" height="100%" justify="center" align="center">
        <Loading />
      </FlexBox>
    );
  }

  if (lyricGroups.length === 0) {
    return (
      <FlexBox width="100%" height="100%" justify="center" align="center" className="px-[2vh]">
        <span className="text-[2.2vh] font-semibold text-neutral-200">{t('lyricsNotFound')}</span>
      </FlexBox>
    );
  }

  return (
    <FlexBox
      direction="column"
      width="100%"
      height="100%"
      className="relative z-0 min-h-0 min-w-0 overflow-hidden"
    >
      <div className="relative min-h-0 w-full flex-1 overflow-hidden" onWheel={handleWheel}>
        <div className="absolute inset-0 overflow-hidden px-[2.2vh]">
          {lyricGroups.map((group, index) =>
            renderLyricGroupItem(
              group,
              index,
              currentLineIndex,
              upcomingLineOffsets[index] ?? 0,
              lineActivationAudioTime,
              lineActivationWallTime,
            ),
          )}
        </div>
      </div>
    </FlexBox>
  );
}

export default memo(LRCVisualizer);
