import { useEffect, useRef } from 'react';

const LONG_PRESS_MS = 500;

/**
 * Tells apart a tap of Enter (runs `action` when the key is released) from holding it
 * (runs `onLongPress` after half a second). Only active while `focused` and with `onLongPress`.
 */
export function useLongPressEnter(
  focused: boolean,
  onLongPress: (() => void) | undefined,
  action: (() => void) | undefined,
) {
  const actionRef = useRef(action);
  actionRef.current = action;
  const onLongPressRef = useRef(onLongPress);
  onLongPressRef.current = onLongPress;
  const enabled = focused && !!onLongPress;

  useEffect(() => {
    if (!enabled) return;

    let timerId: ReturnType<typeof setTimeout> | null = null;
    let longPressTriggered = false;
    // Only a press that started here counts: the release of an Enter that activated something
    // else (a dialog button that gave the focus back) must not run the action
    let pressStartedHere = false;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Enter' || e.repeat) return;
      pressStartedHere = true;
      longPressTriggered = false;
      timerId = setTimeout(() => {
        longPressTriggered = true;
        onLongPressRef.current?.();
      }, LONG_PRESS_MS);
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.key !== 'Enter' || !pressStartedHere) return;
      pressStartedHere = false;
      if (timerId) {
        clearTimeout(timerId);
        timerId = null;
      }
      if (!longPressTriggered) actionRef.current?.();
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      if (timerId) clearTimeout(timerId);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [enabled]);
}
