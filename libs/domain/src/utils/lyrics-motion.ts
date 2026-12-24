import type { LyricGroup } from './lyrics';

/**
 * Layout and motion of the lyrics, shared by the desktop, web and mobile clients so the three look
 * and move the same.
 *
 * Distances are in "units": the desktop client draws a unit as `1vh`, the web client as `--lu` (the
 * same in a wide window, smaller in a narrow one) and the mobile client as the dp that make its
 * original lyrics as big, in proportion, as the desktop ones (6.5 units). Measured heights are in px
 * (dp). Time is in ms.
 *
 * The lyrics are a vertical list. The current line is centered; the lines after it hang below, each
 * one a fixed gap under the container of the one before it, whatever it measures; the lines before
 * it are stacked above it the same way.
 */

// ─── Settings (tune here) ────────────────────────────────────────────────────────────────────────

/** Fixed space between the containers of two consecutive lines */
export const LINE_GAP_UNITS = 8;
/** How long a line takes to move when the lyrics advance */
export const LINE_MOVE_DURATION_MS = 750;
/** Each line starts to move this long after the one before it, without waiting for it to end */
export const LINE_MOVE_STAGGER_MS = 70;
/** Starts fast and slows down progressively (a cubic-bezier) */
export const LINE_MOVE_EASING = [0.22, 1, 0.36, 1] as const;
/** How long the fades last */
export const LINE_FADE_DURATION_MS = 300;
/** If the lines change faster than a move lasts, the animations speed up, down to this fraction */
export const MIN_MOTION_SCALE = 0.3;
/** Lines rendered before and after the current one: the previous one (leaving) and two (+1 spare) */
export const RENDERED_LINES_BEFORE = 2;
export const RENDERED_LINES_AFTER = 3;
/** Height (per unit of weight) assumed for a line that has not been measured yet */
export const UNMEASURED_LINE_UNITS_PER_WEIGHT = 6;
/** Space between the rows of a line (original, pronunciation, translation) */
export const ROWS_GAP_UNITS = 1;

/** Pronunciation and translation are a little less white than the original lyrics */
export const SECONDARY_TEXT_COLOR = '#d4d4d4';
/** Each synchronized piece of the original lyrics starts this far below and rises into place */
export const RISE_OFFSET_UNITS = 0.35;
/** The rise lasts this many times what the fill of the piece does (slower), within these limits */
export const RISE_DURATION_FACTOR = 3;
export const RISE_MIN_DURATION_MS = 500;
export const RISE_MAX_DURATION_MS = 1800;
/** CSS `ease-out` (a cubic-bezier) */
export const RISE_EASING = [0, 0, 0.58, 1] as const;
/** A synchronized piece fills for at least this long, so fast syllables never look like a snap */
export const MIN_FILL_DURATION_MS = 150;

/**
 * Emphasis (the Apple Music "wave"): a word of the original lyrics that is held for a while and is
 * short is animated letter by letter. Every letter swells a little as it fills and goes back to its
 * size, so the swelling runs through the word like a wave, at the pace of the singer. Long words are not animated
 * (a wave through nine letters looks busy), and neither are short ones, however short they are sung.
 */
export const EMPHASIS_MIN_DURATION_MS = 900;
export const EMPHASIS_MAX_LETTERS = 7;
/** Size of a letter at the top of its swell */
export const EMPHASIS_SCALE = 1.06;
/**
 * How long the swell of a letter lasts, in times what the letter takes to fill. The more, the
 * smoother: more letters are swelling at once. It starts when the fill gets to the letter.
 */
export const EMPHASIS_WAVE_SPAN = 4;
/** A swell lasts at least this long, so a fast word does not look like a jolt */
export const EMPHASIS_MIN_SWELL_MS = 700;

// ─── Motion of the lines ─────────────────────────────────────────────────────────────────────────

/** How the lines are animated */
export interface LineMotion {
  moveMs: number;
  staggerMs: number;
  fadeMs: number;
  /**
   * False until the lines on screen have been measured: they are kept invisible and still, so they
   * do not slide from where they were guessed to where they are.
   */
  isReady: boolean;
}

/** `scale` is the speed of the animations: 1 is normal; less is faster */
export function getLineMotion(scale: number, isReady: boolean): LineMotion {
  return {
    moveMs: LINE_MOVE_DURATION_MS * scale,
    staggerMs: LINE_MOVE_STAGGER_MS * scale,
    fadeMs: LINE_FADE_DURATION_MS * Math.max(scale, 0.5),
    isReady,
  };
}

/** Speed of the animations for lines that change `elapsedMs` after the previous change */
export function getMotionScale(elapsedMs: number): number {
  return Math.min(1, Math.max(MIN_MOTION_SCALE, elapsedMs / LINE_MOVE_DURATION_MS));
}

/** First and last line that are rendered, around the current one */
export function getRenderedRange(groupCount: number, currentLineIndex: number) {
  return {
    first: Math.max(0, currentLineIndex - RENDERED_LINES_BEFORE),
    last: Math.min(groupCount - 1, currentLineIndex + RENDERED_LINES_AFTER),
  };
}

export type LineRole = 'current' | 'previous' | 'past' | 'next' | 'second' | 'waiting';

export interface LineAppearance {
  opacity: number;
  blurPx: number;
  zIndex: number;
}

export const LINE_APPEARANCE: Record<LineRole, LineAppearance> = {
  current: { opacity: 1, blurPx: 0, zIndex: 40 },
  // Moves up while it fades out
  previous: { opacity: 0, blurPx: 2, zIndex: 30 },
  past: { opacity: 0, blurPx: 4, zIndex: 10 },
  next: { opacity: 0.5, blurPx: 4, zIndex: 25 },
  second: { opacity: 0.2, blurPx: 4, zIndex: 20 },
  // Waiting just out of sight: it comes in when it gets to be the second line
  waiting: { opacity: 0, blurPx: 4, zIndex: 5 },
};

export function getLineRole(index: number, currentLineIndex: number): LineRole {
  if (index === currentLineIndex) return 'current';
  if (index === currentLineIndex - 1) return 'previous';
  if (index < currentLineIndex) return 'past';

  const relativeIndex = index - Math.max(currentLineIndex, -1);
  if (relativeIndex === 1) return 'next';
  return relativeIndex === 2 ? 'second' : 'waiting';
}

/** Opacity of a line: before the first line is reached, the first one waits a bit dimmer */
export function getLineOpacity(role: LineRole, currentLineIndex: number): number {
  return role === 'next' && currentLineIndex < 0 ? 0.42 : LINE_APPEARANCE[role].opacity;
}

/**
 * How long a line waits before it starts to move: they move one after the other (the one that
 * leaves first, then the current one, then the next ones), each a bit later than the previous one
 * and without waiting for it to finish.
 */
export function getLineDelayMs(
  role: LineRole,
  index: number,
  currentLineIndex: number,
  staggerMs: number,
): number {
  if (role === 'past') return 0;

  const relativeIndex = index - Math.max(currentLineIndex, -1);
  const order = Math.min(Math.max(relativeIndex + 1, 0), RENDERED_LINES_AFTER + 1);
  return order * staggerMs;
}

// ─── Position of the lines ───────────────────────────────────────────────────────────────────────

/** A length made of units and px, so measured heights (px) and settings (units) can be added */
export interface LineLength {
  units: number;
  px: number;
}

const ZERO: LineLength = { units: 0, px: 0 };
const plus = (a: LineLength, b: LineLength): LineLength => ({
  units: a.units + b.units,
  px: a.px + b.px,
});
const minus = (a: LineLength, b: LineLength): LineLength => ({
  units: a.units - b.units,
  px: a.px - b.px,
});
const half = (a: LineLength): LineLength => ({ units: a.units / 2, px: a.px / 2 });
const gap: LineLength = { units: LINE_GAP_UNITS, px: 0 };

export function getGroupHeightWeight(group: LyricGroup) {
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
 * Where the center of each line from `from` to `to` goes, in distance from the center of the lyrics
 * (by index; down is positive).
 *
 * - The current line is at the center.
 * - Each line after it starts a fixed gap below the container of the one before it, using the
 *   real (measured) heights, so the gap does not depend on how tall the lines are.
 * - Before the first line is reached there is no current line: the first one hangs below the center.
 * - The lines before the current one are stacked above it with the same gap: when the lyrics
 *   advance, the line that was the current one moves up to where it ends above the new current line
 *   (so they never overlap) and then fades out. The older ones follow above it (not seen).
 */
export function buildLineCenters(
  lyricGroups: LyricGroup[],
  currentLineIndex: number,
  lineHeights: Record<number, number>,
  from: number,
  to: number,
): LineLength[] {
  const centers: LineLength[] = [];
  const heightOf = (index: number): LineLength => {
    const measured = lineHeights[index];
    return measured === undefined
      ? {
          units: getGroupHeightWeight(lyricGroups[index]) * UNMEASURED_LINE_UNITS_PER_WEIGHT,
          px: 0,
        }
      : { units: 0, px: measured };
  };

  const anchor = Math.max(currentLineIndex, -1);
  let center = ZERO;
  let lowerHalf = anchor >= 0 ? half(heightOf(anchor)) : ZERO;
  if (anchor >= from) centers[anchor] = center;

  for (let index = anchor + 1; index <= to; index += 1) {
    const ownHalf = half(heightOf(index));
    center = plus(plus(plus(center, lowerHalf), gap), ownHalf);
    centers[index] = center;
    lowerHalf = ownHalf;
  }

  // The lines before the current one are stacked above it, with the same gap
  center = ZERO;
  let upperHalf = anchor >= 0 ? half(heightOf(anchor)) : ZERO;
  for (let index = anchor - 1; index >= from; index -= 1) {
    const ownHalf = half(heightOf(index));
    center = minus(minus(minus(center, upperHalf), gap), ownHalf);
    centers[index] = center;
    upperHalf = ownHalf;
  }

  return centers;
}

// ─── Synchronized pieces of a line ───────────────────────────────────────────────────────────────

/**
 * - `done`: filled and risen (the line has passed, or the piece is over)
 * - `idle`: not started and not waiting for its time (empty and below)
 * - `scheduled`: waits for its time
 * - `running`: in the middle of the piece
 */
export type SegmentPhase = 'done' | 'idle' | 'scheduled' | 'running';

export interface SegmentTiming {
  phase: SegmentPhase;
  /** How much of the piece is drawn (0 to 1) */
  fillProgress: number;
  /** How much of the rise has happened (0 to 1) */
  riseProgress: number;
  /** Total duration of the fill and of the rise */
  fillMs: number;
  riseMs: number;
  /** What is left of them, for a piece that is running (or all of it, for one that is scheduled) */
  fillRemainingMs: number;
  riseRemainingMs: number;
  /** How long until a scheduled piece starts */
  waitMs: number;
}

/**
 * When a synchronized piece (a syllable, a symbol or a word) of the line fills and rises. The audio
 * position is estimated from the wall clock, so the animations go on even when paused.
 */
export function getSegmentTiming(
  segment: { startTime: number; endTime: number | null },
  isCurrentLine: boolean,
  isPastLine: boolean,
  lineActivationAudioTime: number | null,
  lineActivationWallTime: number | null,
  nowMs: number,
): SegmentTiming {
  const totalDurationSec = segment.endTime ? segment.endTime - segment.startTime : 0.3;
  const fillMs = Math.max(totalDurationSec * 1000, MIN_FILL_DURATION_MS);
  const riseMs = Math.min(
    Math.max(fillMs * RISE_DURATION_FACTOR, RISE_MIN_DURATION_MS),
    RISE_MAX_DURATION_MS,
  );
  const timing = (phase: SegmentPhase, fill: number, rise: number): SegmentTiming => ({
    phase,
    fillProgress: fill,
    riseProgress: rise,
    fillMs,
    riseMs,
    fillRemainingMs: fillMs,
    riseRemainingMs: riseMs,
    waitMs: 0,
  });

  if (isPastLine) return timing('done', 1, 1);
  if (!isCurrentLine || lineActivationAudioTime === null || lineActivationWallTime === null) {
    return timing('idle', 0, 0);
  }

  // Audio position right now, from the wall-clock time elapsed since the line became active
  const audioNow = lineActivationAudioTime + (nowMs - lineActivationWallTime) / 1000;
  if (audioNow >= (segment.endTime ?? segment.startTime + totalDurationSec)) {
    return timing('done', 1, 1);
  }

  if (audioNow >= segment.startTime) {
    // Already in the middle of the piece: it is drawn as far as it should be, and animates the rest
    const elapsedMs = (audioNow - segment.startTime) * 1000;
    const fillProgress = Math.min(elapsedMs / (totalDurationSec * 1000), 1);
    return {
      ...timing('running', fillProgress, Math.min(elapsedMs / riseMs, 1)),
      fillRemainingMs: Math.max((1 - fillProgress) * fillMs, MIN_FILL_DURATION_MS),
      riseRemainingMs: Math.max(riseMs - elapsedMs, MIN_FILL_DURATION_MS),
    };
  }

  // It has not started: it waits for its time
  return {
    ...timing('scheduled', 0, 0),
    waitMs: Math.max((segment.startTime - audioNow) * 1000, 0),
  };
}

// ─── Emphasis of a word ──────────────────────────────────────────────────────────────────────────

const LETTER = /[\p{L}\p{M}\p{N}]/u;

/** The characters of a piece that are animated one by one (the spaces are left as they are) */
export function splitLetters(text: string): string[] {
  return Array.from(text);
}

export function isLetter(character: string): boolean {
  return LETTER.test(character);
}

/**
 * Whether a word (its syllables, in order) gets the letter-by-letter wave: it is held for at least
 * `EMPHASIS_MIN_DURATION_MS` and has at most `EMPHASIS_MAX_LETTERS` letters.
 */
export function isEmphasizedWord(
  syllables: { text: string; startTime: number; endTime: number | null }[],
): boolean {
  const first = syllables[0];
  const last = syllables.at(-1);
  if (!first || !last || last.endTime === null) return false;

  const letters = syllables.reduce(
    (total, syllable) => total + splitLetters(syllable.text).filter(isLetter).length,
    0,
  );
  const durationMs = (last.endTime - first.startTime) * 1000;
  return letters > 0 && letters <= EMPHASIS_MAX_LETTERS && durationMs >= EMPHASIS_MIN_DURATION_MS;
}

/**
 * Which syllables of a word get the wave: all of them if the word as a whole does. If it does not,
 * each one that would as a word of its own, as Apple Music does with the "one" of a long "everyone".
 */
export function getEmphasizedSyllables(
  syllables: { text: string; startTime: number; endTime: number | null }[],
): boolean[] {
  const wholeWord = isEmphasizedWord(syllables);
  return syllables.map((syllable) => wholeWord || isEmphasizedWord([syllable]));
}

/**
 * When each letter of a piece swells, for a piece that is `running` or `scheduled`. It follows the
 * fill: `letters` says which part of the piece each one takes (0 to 1, from its left to its right
 * edge); its swell starts when the fill gets to it and is as slow or fast as the fill is. `delayMs`
 * is from now (negative: it already started). Empty for a piece that is over or has not been reached.
 */
export function getLetterWaves(
  letters: { start: number; end: number }[],
  timing: SegmentTiming,
): { delayMs: number; durationMs: number }[] {
  if (timing.phase !== 'running' && timing.phase !== 'scheduled') return [];

  const origin = timing.phase === 'running' ? -timing.fillProgress * timing.fillMs : timing.waitMs;

  return letters.map(({ start, end }) => ({
    delayMs: origin + start * timing.fillMs,
    durationMs: Math.max((end - start) * timing.fillMs * EMPHASIS_WAVE_SPAN, EMPHASIS_MIN_SWELL_MS),
  }));
}
