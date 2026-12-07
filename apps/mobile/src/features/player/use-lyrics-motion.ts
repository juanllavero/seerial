// Same as `libs/hooks/src/use-lyrics-motion.ts`, which the desktop and web clients use: this one does
// not depend on `@seerial/hooks`. Keep the two in step.
import {
  getLineMotion,
  getMotionScale,
  getRenderedRange,
  type LyricGroup,
  type LyricsLine,
} from '@seerial/domain';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

/**
 * State shared by the desktop, web and mobile lyrics: the measured height of each line, and the
 * speed of the animations. How the heights are measured (a ResizeObserver, `onLayout`) and how the
 * lines are drawn depends on the platform.
 */

const NO_HEIGHTS: Record<number, number> = {};

interface MeasuredHeights {
  groups: LyricGroup[];
  heights: Record<number, number>;
}

export interface LineHeightUpdate {
  index: number;
  height: number;
}

/** The heights after a batch of measurements (the same object when nothing changed) */
function applyHeights(
  previous: MeasuredHeights,
  groups: LyricGroup[],
  updates: LineHeightUpdate[],
): MeasuredHeights {
  const sameGroups = previous.groups === groups;
  const heights: Record<number, number> = sameGroups ? { ...previous.heights } : {};
  let changed = !sameGroups;

  for (const { index, height } of updates) {
    if (heights[index] !== height) {
      heights[index] = height;
      changed = true;
    }
  }

  return changed ? { groups, heights } : previous;
}

/**
 * Real height (px) of the container of each line that is on screen. The gap between lines is fixed,
 * so the position of each one depends on the height of the ones before it. The heights belong to a
 * set of groups: other lyrics, or other rows (pronunciation, translation), measure again.
 * `reportHeights` is how the platform tells the measurements.
 */
export function useLineHeights(lyricGroups: LyricGroup[]) {
  const [measured, setMeasured] = useState<MeasuredHeights>({ groups: lyricGroups, heights: {} });
  const lyricGroupsRef = useRef(lyricGroups);
  lyricGroupsRef.current = lyricGroups;

  const reportHeights = useCallback((updates: LineHeightUpdate[]) => {
    setMeasured((previous) => applyHeights(previous, lyricGroupsRef.current, updates));
  }, []);

  return {
    lineHeights: measured.groups === lyricGroups ? measured.heights : NO_HEIGHTS,
    reportHeights,
  };
}

/**
 * Which lines are rendered and how they are animated.
 *
 * - If the lines change faster than a move lasts, the animations speed up, so the flow goes on
 *   without piling them up.
 * - Until the lines on screen are measured their position is a guess: they wait, invisible and
 *   still, and then come in (fading in) already in place. The same after a jump (seeking), which
 *   shows other lines.
 */
export function useLineMotion(
  lyrics: LyricsLine[],
  groupCount: number,
  currentLineIndex: number,
  lineHeights: Record<number, number>,
) {
  const motionRef = useRef({ index: currentLineIndex, at: performance.now(), scale: 1, epoch: 0 });
  if (motionRef.current.index !== currentLineIndex) {
    const now = performance.now();
    const isJump = Math.abs(currentLineIndex - motionRef.current.index) > 1;
    motionRef.current = {
      index: currentLineIndex,
      at: now,
      scale: getMotionScale(now - motionRef.current.at),
      epoch: motionRef.current.epoch + (isJump ? 1 : 0),
    };
  }

  const { first: firstRenderedLine, last: lastRenderedLine } = getRenderedRange(
    groupCount,
    currentLineIndex,
  );

  const [readyFor, setReadyFor] = useState<{ lyrics: LyricsLine[]; epoch: number } | null>(null);
  const { epoch } = motionRef.current;
  const isReady = readyFor?.lyrics === lyrics && readyFor.epoch === epoch;
  const isWindowMeasured = useMemo(() => {
    for (let index = firstRenderedLine; index <= lastRenderedLine; index += 1) {
      if (lineHeights[index] === undefined) return false;
    }
    return true;
  }, [lineHeights, firstRenderedLine, lastRenderedLine]);

  useEffect(() => {
    if (isWindowMeasured && !isReady) setReadyFor({ lyrics, epoch });
  }, [isWindowMeasured, isReady, lyrics, epoch]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: the speed is read from the ref, and it only changes with the current line
  const motion = useMemo(
    () => getLineMotion(motionRef.current.scale, isReady),
    [currentLineIndex, isReady],
  );

  return { motion, firstRenderedLine, lastRenderedLine };
}
