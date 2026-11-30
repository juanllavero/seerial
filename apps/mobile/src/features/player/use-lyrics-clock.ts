import type { LyricGroup } from '@seerial/domain';
import { useEffect, useState } from 'react';
import { type SharedValue, useSharedValue } from 'react-native-reanimated';
import { getLivePositionMs } from '../../../modules/seerial-player';

/** Index of the last group that has started at `seconds` (-1 before the first one) */
function findActiveIndex(groups: LyricGroup[], seconds: number): number {
  let low = 0;
  let high = groups.length - 1;
  let found = -1;
  while (low <= high) {
    const middle = (low + high) >> 1;
    if (groups[middle].time <= seconds) {
      found = middle;
      low = middle + 1;
    } else {
      high = middle - 1;
    }
  }
  return found;
}

/**
 * Reads the playback position every frame (from the native engine snapshot, extrapolated) and
 * exposes it as a shared value for word-by-word animations. React only re-renders when the
 * active line changes.
 */
export function useLyricsClock(groups: LyricGroup[], enabled: boolean) {
  const position: SharedValue<number> = useSharedValue(0);
  const [activeIndex, setActiveIndex] = useState(-1);

  useEffect(() => {
    if (!enabled || groups.length === 0) return;
    let frame = 0;
    let lastIndex = -2;

    const tick = () => {
      const seconds = getLivePositionMs() / 1000;
      position.value = seconds;
      const index = findActiveIndex(groups, seconds);
      if (index !== lastIndex) {
        lastIndex = index;
        setActiveIndex(index);
      }
      frame = requestAnimationFrame(tick);
    };

    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [groups, enabled, position]);

  return { position, activeIndex };
}
