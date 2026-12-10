import { getCurrentFocusKey, setFocus } from '@noriginmedia/norigin-spatial-navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigationType } from 'react-router';

/** Last focused card of every grid, by route. */
const focusByRoute = new Map<string, string>();

/**
 * Moments, after the grid appears, at which its focus is placed again if something else took it:
 * focusing is asynchronous and the screen being left may still be moving the focus.
 */
const RESTORE_CHECKS_MS = [0, 60, 160, 320];

/**
 * Keeps the focused card of a grid and gives it back when returning to it. Each grid has its own
 * memory, by route: the focus of other screens (a collection, the home, another library) neither
 * overwrites it nor is taken from it.
 */
export function useGridFocus(content: { id: string }[] | undefined) {
  const { pathname } = useLocation();
  const navigationType = useNavigationType();
  // The route of this grid: the location changes before the screen is left
  const [route] = useState(pathname);
  // Only coming back to the grid (and to its own memory) the focus is restored: arriving at it
  // from anywhere else starts at its first card, even if another library has a card with the same
  // id (a collection can be in the movies and in the music)
  const [focusedId, setFocusedId] = useState(() =>
    navigationType === 'POP' ? focusByRoute.get(route) : undefined,
  );
  const focusedIdRef = useRef(focusedId);
  // True while the grid only places the focus it starts with, which must jump there at once. It
  // changes in the same render as the first move of the user, so that move is already animated
  const [isRestoringFocus, setIsRestoringFocus] = useState(true);
  const startIdRef = useRef(focusedId);
  const restoringIdRef = useRef<string | undefined>(undefined);

  useEffect(() => {
    if (!content || content.length === 0) return;

    const savedId = focusedIdRef.current;
    const targetId = content.some((item) => item.id === savedId) ? savedId : content[0].id;
    if (!targetId) return;
    restoringIdRef.current = targetId;
    startIdRef.current = targetId;

    const timers = RESTORE_CHECKS_MS.map((delay) =>
      window.setTimeout(() => {
        if (getCurrentFocusKey() !== targetId) setFocus(targetId);
      }, delay),
    );
    const stopRestoring = () => {
      restoringIdRef.current = undefined;
      for (const timer of timers) window.clearTimeout(timer);
    };
    timers.push(window.setTimeout(stopRestoring, (RESTORE_CHECKS_MS.at(-1) ?? 0) + 100));
    // The user takes over as soon as they press a key
    window.addEventListener('keydown', stopRestoring, { once: true });

    return () => {
      window.removeEventListener('keydown', stopRestoring);
      stopRestoring();
    };
  }, [content]);

  /** Returns `false` for a focus that is not the user's and must be ignored. */
  const rememberFocus = useCallback(
    (id: string): boolean => {
      if (restoringIdRef.current && restoringIdRef.current !== id) return false;
      focusedIdRef.current = id;
      focusByRoute.set(route, id);
      setFocusedId(id);
      if (id !== startIdRef.current) setIsRestoringFocus(false);
      return true;
    },
    [route],
  );

  return { focusedId, isRestoringFocus, rememberFocus };
}
