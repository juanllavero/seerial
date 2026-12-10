import { create } from 'zustand';
import { watchFrames } from '@/shared/debug/perf';
import { setInputLocked } from './input-lock';

/**
 * Between the details of a video and its player: the screen goes to black (the details dim and the
 * video that was playing fades out), the page changes under it and the black goes away. The player
 * is another layout, painted by mpv under the web, so the only thing that can be moved is the web:
 * the black is what the two pages share.
 */
const COVER_MS = 220;
const REVEAL_MS = 420;
/** A cover that was never lifted (the page it waited for never came) goes away by itself. */
const FAILSAFE_MS = 8000;

interface ScreenCoverState {
  covered: boolean;
  ms: number;
}

export const useScreenCover = create<ScreenCoverState>()(() => ({ covered: false, ms: COVER_MS }));

let revealTimer: ReturnType<typeof setTimeout> | undefined;
let failsafeTimer: ReturnType<typeof setTimeout> | undefined;

function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** The screen goes to black; resolves when it is. */
export function coverScreen(): Promise<void> {
  clearTimeout(revealTimer);
  clearTimeout(failsafeTimer);
  if (prefersReducedMotion()) return Promise.resolve();

  setInputLocked('screen-cover', true);
  watchFrames('player (black in and out)', 2200);
  useScreenCover.setState({ covered: true, ms: COVER_MS });
  failsafeTimer = setTimeout(() => revealScreen(0), FAILSAFE_MS);
  return new Promise((resolve) => setTimeout(resolve, COVER_MS + 20));
}

/** The black goes away, after `delayMs` (the time the page under it needs to be there). */
export function revealScreen(delayMs: number): void {
  clearTimeout(revealTimer);
  revealTimer = setTimeout(() => {
    clearTimeout(failsafeTimer);
    useScreenCover.setState({ covered: false, ms: REVEAL_MS });
    setTimeout(() => setInputLocked('screen-cover', false), REVEAL_MS);
  }, delayMs);
}

/** Goes to the page of a video: the details dim to black, the player takes over under it. */
export async function goToPlayer(navigate: () => void): Promise<void> {
  await coverScreen();
  navigate();
  revealScreen(450);
}

export function isPlayerPath(pathname: string): boolean {
  return pathname.startsWith('/video-player');
}

/** Leaves the player: the video fades to black and the page that opened it comes back from it. */
export async function leavePlayer(navigate: () => void): Promise<void> {
  await coverScreen();
  navigate();
  revealScreen(450);
}

/** The black layer; it is over everything and blocks the clicks while it is there. */
export function ScreenCoverLayer() {
  const covered = useScreenCover((state) => state.covered);
  const ms = useScreenCover((state) => state.ms);

  return (
    <div
      aria-hidden
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 99999,
        background: '#000',
        opacity: covered ? 1 : 0,
        pointerEvents: covered ? 'auto' : 'none',
        transition: `opacity ${ms}ms ease-in-out`,
        willChange: 'opacity',
      }}
    />
  );
}
