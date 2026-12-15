import { useEffect } from 'react';

const IDLE_CLASS = 'cursor-idle';
const DEFAULT_IDLE_MS = 2500;
// Webviews fire mousemove without the mouse moving (content scrolling or changing under the
// pointer, window focus changes); only a real displacement counts as the user using the mouse
const MIN_MOVE_PX = 2;

/**
 * Keeps the mouse pointer out of sight in the whole app: it is hidden from the start and whenever a
 * key is pressed, it appears while the mouse is really moved or clicked, and it goes away again after
 * `idleMs` without moving it. The app is meant for keyboard or gamepad, so the pointer is only a
 * fallback and must never stay on screen by itself (for example when coming back from the player).
 */
export function useIdleCursor(enabled = true, idleMs = DEFAULT_IDLE_MS) {
  useEffect(() => {
    if (!enabled) return;

    const root = document.documentElement;
    let timeout: number | undefined;
    let last: { x: number; y: number } | null = null;

    const hide = () => {
      window.clearTimeout(timeout);
      root.classList.add(IDLE_CLASS);
    };

    const scheduleHide = () => {
      window.clearTimeout(timeout);
      timeout = window.setTimeout(hide, idleMs);
    };

    const reveal = () => {
      root.classList.remove(IDLE_CLASS);
      scheduleHide();
    };

    const handleMove = (event: MouseEvent) => {
      const previous = last;
      last = { x: event.screenX, y: event.screenY };
      // The first event only tells where the pointer is
      if (!previous) return;
      if (Math.hypot(last.x - previous.x, last.y - previous.y) < MIN_MOVE_PX) return;
      reveal();
    };

    // Whatever brought the window back (player, other app), the pointer must not be left showing
    const handleReturn = () => {
      if (document.visibilityState === 'visible') scheduleHide();
    };

    hide();
    window.addEventListener('keydown', hide, true);
    window.addEventListener('mousemove', handleMove);
    window.addEventListener('mousedown', reveal);
    window.addEventListener('wheel', reveal, { passive: true });
    window.addEventListener('focus', handleReturn);
    document.addEventListener('visibilitychange', handleReturn);

    return () => {
      window.clearTimeout(timeout);
      window.removeEventListener('keydown', hide, true);
      window.removeEventListener('mousemove', handleMove);
      window.removeEventListener('mousedown', reveal);
      window.removeEventListener('wheel', reveal);
      window.removeEventListener('focus', handleReturn);
      document.removeEventListener('visibilitychange', handleReturn);
      root.classList.remove(IDLE_CLASS);
    };
  }, [enabled, idleMs]);
}
