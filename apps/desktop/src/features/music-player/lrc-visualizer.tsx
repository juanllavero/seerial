import {
  buildLineCenters,
  EMPHASIS_SCALE,
  getEmphasizedSyllables,
  getLetterWaves,
  getLineDelayMs,
  getLineOpacity,
  getLineRole,
  getSegmentTiming,
  isLetter,
  LINE_APPEARANCE,
  LINE_MOVE_EASING,
  type LineMotion,
  type LineRole,
  type LyricsLine,
  RISE_OFFSET_UNITS,
  SECONDARY_TEXT_COLOR,
  type SegmentTiming,
  splitLetters,
} from '@seerial/domain';
import { useLineHeights, useLineMotion } from '@seerial/hooks';
import { useMusicStore } from '@seerial/stores';
import type { CSSProperties, WheelEvent } from 'react';
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
import { useIsWarmingUp } from '@/shared/utils/playback-delay';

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

// ─── Layout and motion of the lines ─────────────────────────────────────────────────────────────
//
// The values (gap between lines, durations, easing, roles...) are shared with the web and the mobile
// clients, so the three look and move the same: see `lyrics-motion` in @seerial/domain. Here a
// distance unit is a `vh`.

const LINE_MOVE_EASING_CSS = `cubic-bezier(${LINE_MOVE_EASING.join(', ')})`;

/** Color of the text of a line, by role */
const LINE_TEXT_CLASS: Record<LineRole, string> = {
  current: 'text-white',
  previous: 'text-neutral-300',
  past: 'text-neutral-400',
  next: 'text-neutral-100',
  second: 'text-neutral-400',
  waiting: 'text-neutral-400',
};

/**
 * Space between the rows of a line (original, pronunciation, translation): `ROWS_GAP_UNITS` vh. The
 * same for every role: if it changed when a line becomes the current one, its height would change at
 * the moment the lines start to move, and the positions of the others (which depend on the heights)
 * would shift in the middle of the animation.
 */
const ROWS_GAP_CLASS = 'gap-[1vh]';

/** translateY of each line to render, as a CSS value, by index (its center is placed at 50vh + ...) */
function buildLinePositions(
  lyricGroups: LyricGroup[],
  currentLineIndex: number,
  lineHeights: Record<number, number>,
  from: number,
  to: number,
) {
  return buildLineCenters(lyricGroups, currentLineIndex, lineHeights, from, to).map(
    (center) => `calc(50vh + ${center.units}vh + ${center.px}px - 50%)`,
  );
}

function getLyricsLineState(
  index: number,
  currentLineIndex: number,
  translateY: string,
  motion: LineMotion,
): LyricsLineState {
  const role = getLineRole(index, currentLineIndex);
  const appearance = LINE_APPEARANCE[role];
  const opacity = getLineOpacity(role, currentLineIndex);
  const delayMs = getLineDelayMs(role, index, currentLineIndex, motion.staggerMs);

  return {
    containerClass: 'absolute inset-x-0 will-change-transform',
    textClass: LINE_TEXT_CLASS[role],
    groupClass: ROWS_GAP_CLASS,
    isCurrentLine: role === 'current',
    style: {
      top: 0,
      opacity: motion.isReady ? opacity : 0,
      zIndex: appearance.zIndex,
      filter: appearance.blurPx > 0 ? `blur(${appearance.blurPx}px)` : 'none',
      transform: `translate3d(0, ${translateY}, 0)`,
      transition: motion.isReady
        ? [
            `transform ${motion.moveMs}ms ${LINE_MOVE_EASING_CSS} ${delayMs}ms`,
            // The fades start with the move: the line that leaves fades out while it moves up
            `opacity ${motion.fadeMs}ms ease-out ${delayMs}ms`,
            `filter ${motion.fadeMs}ms ease-out ${delayMs}ms`,
          ].join(', ')
        : 'none',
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
  /** The original lyrics (not the pronunciation): they rise into place as they fill, and are whiter */
  isOriginal: boolean;
  /** The word is held and short: its letters swell one after the other (see `getEmphasizedSyllables`) */
  emphasized?: boolean;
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

interface SegmentCss {
  fill: string;
  /**
   * `null`: the piece is finished, so only its target is set (in place). Its transition is not
   * touched: a rise that is still going on must reach its place smoothly, even when the fill is
   * already complete or the line has passed. (Without a rise going on, it just stays in place.)
   */
  rise: string | null;
}

interface SegmentPlan {
  timing: SegmentTiming;
  /** What it looks like now */
  initial: SegmentCss;
  /** What it animates to, after `waitMs` */
  next?: SegmentCss;
  waitMs?: number;
}

/**
 * Room at the sides of the fill for what a letter draws out of its own box (the tail of a "j", the
 * top of an "f"): the fill clips, and would cut it when the letter is at the edge of the piece. It is
 * a padding, so the width of the fill, and with it the time each letter is reached, stays the same.
 */
const FILL_ROOM_CLASS = '-left-[0.2em] box-content! pl-[0.2em]';
const FILL_ROOM_END = '0.2em';
const FILL_ROOM_END_MS = 60;
/**
 * Width of the soft edge of the fill (em): the white fades into the grey instead of a sharp line.
 * It is centred on where the fill is, so a letter is half white just when its time comes.
 */
const FILL_FEATHER_EM = 0.5;
const FILL_MASK = `linear-gradient(to right, #000 calc(100% - ${FILL_FEATHER_EM}em), transparent)`;

/**
 * How a synchronized piece of a line is drawn: filled (white, from left to right) and, for the original
 * lyrics, risen (from below into its place, slower than the fill). When each thing happens is shared
 * with the other clients (`getSegmentTiming`); here it becomes CSS.
 */
function planSegment(
  segment: LyricSegment,
  isCurrentLine: boolean,
  isPastLine: boolean,
  lineActivationAudioTime: number | null,
  lineActivationWallTime: number | null,
  isOriginal: boolean,
): SegmentPlan {
  const timing = getSegmentTiming(
    segment,
    isCurrentLine,
    isPastLine,
    lineActivationAudioTime,
    lineActivationWallTime,
    Date.now(),
  );

  const color = isOriginal ? '' : `color: ${SECONDARY_TEXT_COLOR};`;
  // Hidden until it starts, as the room at its left would already show
  // The soft edge goes beyond the fill (half of it) while it runs; at the end the whole of it goes past
  // the room at the right, so the last letter is all white
  const fill = (width: string, transition = 'none') => {
    const room =
      width === '100%'
        ? `calc(${FILL_ROOM_END} + ${FILL_FEATHER_EM}em)`
        : `${FILL_FEATHER_EM / 2}em`;
    return `${color} transition: ${transition}; width: ${width}; padding-right: ${room}; mask-image: ${FILL_MASK}; -webkit-mask-image: ${FILL_MASK};`;
  };
  const rise = (offsetVh: number, transition = 'none') =>
    `transform: translateY(${offsetVh}vh); transition: ${transition}; will-change: transform;`;

  const done: SegmentCss = { fill: fill('100%'), rise: null };
  const idle: SegmentCss = {
    fill: `${fill('0%')} visibility: hidden;`,
    rise: rise(RISE_OFFSET_UNITS),
  };
  const animateTo = (fillRemainingMs: number, riseRemainingMs: number): SegmentCss => ({
    fill: fill(
      '100%',
      `width ${fillRemainingMs}ms linear, padding-right ${FILL_ROOM_END_MS}ms linear ${fillRemainingMs}ms`,
    ),
    rise: rise(0, `transform ${riseRemainingMs}ms ease-out`),
  });

  if (timing.phase === 'done') return { timing, initial: done };
  if (timing.phase === 'idle') return { timing, initial: idle };

  if (timing.phase === 'running') {
    return {
      timing,
      initial: {
        fill: fill(`${Math.round(timing.fillProgress * 1000) / 10}%`),
        rise: rise(RISE_OFFSET_UNITS * (1 - timing.riseProgress)),
      },
      next: animateTo(timing.fillRemainingMs, timing.riseRemainingMs),
    };
  }

  // It has not started: it waits for its time
  return {
    timing,
    initial: idle,
    next: animateTo(timing.fillMs, timing.riseMs),
    waitMs: timing.waitMs,
  };
}

const SWELL_KEYFRAMES = 16;

/** The wave of an emphasized piece: each letter swells when the fill gets to it */
function startLetterWaves(root: HTMLElement, timing: SegmentTiming) {
  const letterElements = Array.from(root.querySelectorAll<HTMLElement>('[data-letter]'));
  for (const element of letterElements) {
    for (const animation of element.getAnimations()) animation.cancel();
  }

  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  // Where each letter is within the piece, as the fill (a part of its width) goes over it. Both
  // layers are laid out the same, so the first one of each letter is enough
  const spans = new Map<string | undefined, { start: number; end: number }>();
  for (const element of letterElements) {
    if (spans.has(element.dataset.letter)) continue;
    const start = element.offsetLeft / root.offsetWidth;
    spans.set(element.dataset.letter, {
      start,
      end: start + element.offsetWidth / root.offsetWidth,
    });
  }

  const waves = getLetterWaves(Array.from(spans.values()), timing);
  for (const element of letterElements) {
    const wave = waves[Number(element.dataset.letter)];
    if (!wave || wave.delayMs + wave.durationMs <= 0) continue;

    element.animate(
      // A squared sine: unlike a plain one it also starts and ends gently. Many keyframes, as the
      // browser draws straight lines between them
      Array.from({ length: SWELL_KEYFRAMES + 1 }, (_, step) => {
        const offset = step / SWELL_KEYFRAMES;
        const swell = Math.sin(Math.PI * offset) ** 2;
        return { offset, transform: `scale(${1 + (EMPHASIS_SCALE - 1) * swell})` };
      }),
      { delay: wave.delayMs, duration: wave.durationMs, easing: 'linear' },
    );
  }
}

/** The letters of an emphasized piece, each one its own box (the spaces stay as they are) */
function renderLetters(text: string) {
  let letterIndex = 0;
  return splitLetters(text).map((character, index) => {
    if (!isLetter(character)) return character;

    const letter = letterIndex;
    letterIndex += 1;
    return (
      <span
        // biome-ignore lint/suspicious/noArrayIndexKey: the letters of a piece never reorder
        key={index}
        data-letter={letter}
        className="inline-block origin-bottom"
        // The global `span` color rule would make every letter white: take the one of the layer
        style={{ color: 'inherit' }}
      >
        {character}
      </span>
    );
  });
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
  isOriginal,
  emphasized = false,
}: EnhancedSegmentProps) {
  const fillRef = useRef<HTMLSpanElement>(null);
  const riseRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const fillElement = fillRef.current;
    if (!fillElement) return;

    const riseElement = isOriginal ? riseRef.current : null;
    const apply = ({ fill, rise }: SegmentCss) => {
      fillElement.style.cssText = fill;
      if (!riseElement) return;

      if (rise === null) riseElement.style.transform = 'translateY(0)';
      else riseElement.style.cssText = rise;
    };

    const plan = planSegment(
      segment,
      isCurrentLine,
      isPastLine,
      lineActivationAudioTime,
      lineActivationWallTime,
      isOriginal,
    );
    apply(plan.initial);

    if (emphasized && riseElement && plan.timing.phase !== 'done') {
      startLetterWaves(riseElement, plan.timing);
    }

    const { next, waitMs = 0 } = plan;
    if (!next) return;

    const timerId = setTimeout(() => {
      requestAnimationFrame(() => apply(next));
    }, waitMs);

    return () => clearTimeout(timerId);
  }, [
    isCurrentLine,
    isPastLine,
    lineActivationAudioTime,
    lineActivationWallTime,
    segment,
    isOriginal,
    emphasized,
  ]);

  // An emphasized word draws each letter on its own so it can swell; the fill still clips both layers
  const content = emphasized ? renderLetters(segment.text) : segment.text;

  return (
    <span
      ref={riseRef}
      // whitespace-pre is key for keeping Asian characters properly aligned
      className={`relative inline-block align-bottom ${lineSizeClass} whitespace-pre`}
      style={isOriginal ? { transform: `translateY(${RISE_OFFSET_UNITS}vh)` } : undefined}
    >
      {/* 1. Background layer (dimmed) */}
      <span className={isCurrentLine ? 'text-white/30!' : 'text-white/20'}>{content}</span>

      {/* 2. Fill layer — width driven imperatively via ref */}
      <span
        ref={fillRef}
        className={`absolute ${FILL_ROOM_CLASS} overflow-hidden whitespace-pre text-white will-change-[width] ${emphasized ? '-inset-y-[0.25em] py-[0.25em]' : 'inset-y-0'}`}
        style={{
          width: '0%',
          visibility: 'hidden',
          color: isOriginal ? undefined : SECONDARY_TEXT_COLOR,
        }}
      >
        {content}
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
  isOriginal: boolean,
  emphasized = false,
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
      isOriginal={isOriginal}
      emphasized={emphasized}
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

  const renderSegment = (
    segment: LyricSegment,
    sizeClass: string,
    isOriginal: boolean,
    emphasized = false,
  ) =>
    renderEnhancedSegment(
      segment,
      sizeClass,
      isCurrentLine,
      isPastLine,
      lineActivationAudioTime,
      lineActivationWallTime,
      isOriginal,
      emphasized,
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
                  getEmphasizedSyllables(origSegments).map((emphasized, index) =>
                    renderSegment(origSegments[index], origSizeClass, true, emphasized),
                  )
                ) : (
                  <span className={origSizeClass}>&nbsp;</span>
                )}
              </div>
              <div className="flex items-start">
                {pronSegments.length > 0 ? (
                  pronSegments.map((segment) => renderSegment(segment, pronSizeClass, false))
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
        // Not the original (the pronunciation): a little less white (the span rule beats classes)
        style={lineIndex === 0 ? undefined : { color: SECONDARY_TEXT_COLOR }}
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
      {groupSegmentsIntoWords(line.segments).map((word) => {
        const emphasized = getEmphasizedSyllables(word);
        return (
          <span
            key={`${word[0].startTime}-${word[0].text}`}
            className="inline-flex items-end whitespace-nowrap"
          >
            {word.map((segment, syllableIndex) =>
              renderEnhancedSegment(
                segment,
                lineSizeClass,
                isCurrentLine,
                isPastLine,
                lineActivationAudioTime,
                lineActivationWallTime,
                lineIndex === 0,
                lineIndex === 0 && emphasized[syllableIndex],
              ),
            )}
          </span>
        );
      })}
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
          true,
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
  translateY: string,
  motion: LineMotion,
  lineActivationAudioTime: number | null,
  lineActivationWallTime: number | null,
): GroupRenderState {
  const { containerClass, textClass, groupClass, isCurrentLine, style } = getLyricsLineState(
    index,
    currentLineIndex,
    translateY,
    motion,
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
          style={{ color: SECONDARY_TEXT_COLOR }}
        >
          {group.translationText}
        </span>
      )}
      {!!group.translationBackgroundVocals && (
        <span
          key="translation-bg-vocals"
          className={`bg-transparent px-[1vh] leading-normal whitespace-normal wrap-break-word opacity-75 transition-all duration-300 ease-out ${state.textClass} ${getLineSizeClass(2)}`}
          style={{ color: SECONDARY_TEXT_COLOR }}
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
  translateY: string,
  motion: LineMotion,
  registerLine: (element: HTMLElement | null) => void,
  lineActivationAudioTime: number | null,
  lineActivationWallTime: number | null,
) {
  const state = getGroupRenderState(
    group,
    index,
    currentLineIndex,
    translateY,
    motion,
    lineActivationAudioTime,
    lineActivationWallTime,
  );

  return (
    <div
      key={getGroupKey(group)}
      ref={registerLine}
      data-line-index={index}
      className={`${state.alignClass} ${state.containerClass}`}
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

/**
 * The height of each rendered line, measured with a ResizeObserver. `registerLine` goes in the `ref`
 * of each line. The state is shared with the other clients (`useLineHeights`).
 */
function useMeasuredLines(lyricGroups: LyricGroup[]) {
  const { lineHeights, reportHeights } = useLineHeights(lyricGroups);
  const observerRef = useRef<ResizeObserver | null>(null);
  const linesRef = useRef(new Set<HTMLElement>());

  const registerLine = useCallback(
    (element: HTMLElement | null) => {
      if (!element) return;
      linesRef.current.add(element);

      if (!observerRef.current) {
        observerRef.current = new ResizeObserver((entries) => {
          const updates: { index: number; height: number }[] = [];

          for (const entry of entries) {
            const line = entry.target as HTMLElement;
            // A line that has left reports no size
            if (!line.isConnected) {
              observerRef.current?.unobserve(line);
              linesRef.current.delete(line);
              continue;
            }

            updates.push({
              index: Number(line.dataset.lineIndex),
              height: Math.round(entry.borderBoxSize?.[0]?.blockSize ?? entry.contentRect.height),
            });
          }

          reportHeights(updates);
        });
      }

      observerRef.current.observe(element);
    },
    [reportHeights],
  );

  // New groups (pronunciation or translation shown) throw the heights away, but a line whose size
  // did not change reports nothing: without measuring them all again some stay unmeasured and the
  // lyrics never become visible.
  // biome-ignore lint/correctness/useExhaustiveDependencies: it runs when the groups change
  useEffect(() => {
    const observer = observerRef.current;
    if (!observer) return;
    for (const line of linesRef.current) {
      if (!line.isConnected) {
        linesRef.current.delete(line);
        continue;
      }
      observer.unobserve(line);
      observer.observe(line);
    }
  }, [lyricGroups]);

  useEffect(
    () => () => {
      observerRef.current?.disconnect();
      observerRef.current = null;
    },
    [],
  );

  return { lineHeights, registerLine };
}

/** A little more than what passes between two readings of the player (500 ms) */
const READING_LIFE_S = 0.7;
/** What the animations can be off by before they are put back in step (a seek, a pause) */
const MAX_DRIFT_S = 0.1;

/**
 * Position of the song for the lyrics. The player is read every half a second: a line that starts
 * between two readings is given its exact time here, so it neither waits for the next one nor has to
 * be brought forward. It is the same clock the lyrics editor syncs with, so nothing is added to it.
 */
function useLyricsTime(lyricGroups: LyricGroup[]): number {
  const { reading, isRunning } = useMusicStore(
    (state) => ({
      reading: state.currentTime,
      isRunning: state.isPlaying && !state.isLoading,
    }),
    shallow,
  );
  // While the receiver warms up nothing is heard yet and the song will go back to the start: no
  // line may be active (its animation would run on its own and the rewind would show)
  const isWarmingUp = useIsWarmingUp();
  const [reached, setReached] = useState<number | null>(null);

  // A reading can be slightly behind the line that has just started: it must not go back
  const isAhead = reached !== null && reached > reading && reached - reading <= READING_LIFE_S;
  const time = isAhead ? reached : reading;

  useEffect(() => {
    if (!isRunning || isWarmingUp) return;
    const next = lyricGroups.find((group) => group.time > time);
    if (!next || next.time - reading > READING_LIFE_S) return;

    const timer = setTimeout(() => setReached(next.time), (next.time - time) * 1000);
    return () => clearTimeout(timer);
  }, [isRunning, isWarmingUp, lyricGroups, reading, time]);

  return isWarmingUp ? -1 : time;
}

function LRCVisualizer({
  lyrics,
  isLoading,
  showPronunciation,
  showTranslation,
}: LRCVisualizerProps) {
  const { t } = useTranslation();
  const lyricGroups = useMemo(
    () =>
      buildLyricGroups(lyrics, {
        showPronunciation,
        showTranslation,
      }),
    [lyrics, showTranslation, showPronunciation],
  );
  const currentTime = useLyricsTime(lyricGroups);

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

  // A new position that is not where the animations are by now: a seek, or playing after a pause
  const activation = lineActivationRef.current;
  const isSeeked =
    currentTime !== prevAudioTimeRef.current &&
    activation !== null &&
    Math.abs(currentTime - activation.audioTime - (Date.now() - activation.wallTime) / 1000) >
      MAX_DRIFT_S;
  prevAudioTimeRef.current = currentTime;

  if (prevLineIndexRef.current !== currentLineIndex || isSeeked) {
    prevLineIndexRef.current = currentLineIndex;
    lineActivationRef.current =
      currentLineIndex >= 0 ? { audioTime: currentTime, wallTime: Date.now() } : null;
  }

  const lineActivationAudioTime = lineActivationRef.current?.audioTime ?? null;
  const lineActivationWallTime = lineActivationRef.current?.wallTime ?? null;

  const { lineHeights, registerLine } = useMeasuredLines(lyricGroups);
  const { motion, firstRenderedLine, lastRenderedLine } = useLineMotion(
    lyrics,
    lyricGroups.length,
    currentLineIndex,
    lineHeights,
  );
  const linePositions = useMemo(
    () =>
      buildLinePositions(
        lyricGroups,
        currentLineIndex,
        lineHeights,
        firstRenderedLine,
        lastRenderedLine,
      ),
    [lyricGroups, currentLineIndex, lineHeights, firstRenderedLine, lastRenderedLine],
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
          {lyricGroups.slice(firstRenderedLine, lastRenderedLine + 1).map((group, offset) => {
            const index = firstRenderedLine + offset;

            return renderLyricGroupItem(
              group,
              index,
              currentLineIndex,
              linePositions[index],
              motion,
              registerLine,
              lineActivationAudioTime,
              lineActivationWallTime,
            );
          })}
        </div>
      </div>
    </FlexBox>
  );
}

export default memo(LRCVisualizer);
