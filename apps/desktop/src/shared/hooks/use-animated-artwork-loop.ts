import { type RefObject, useEffect } from 'react';

/**
 * Replicates Apple Music's animated artwork cycle (measured from a screen capture):
 *  1. Play the clip once (the zoom is baked into the video).
 *  2. Freeze on the last frame.
 *  3. Smoothly rewind to the first frame.
 *  4. Rest briefly on the first frame, then play again.
 *
 * The <video> must NOT have the `loop` attribute.
 */
const END_HOLD_MS = 19000;
const REWIND_MS = 1300;
const START_HOLD_MS = 2200;

const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

export function useAnimatedArtworkLoop(
  videoRef: RefObject<HTMLVideoElement | null>,
  src: string | null | undefined,
  /** Change this when the <video> element is remounted without `src` changing. */
  remountKey?: string,
) {
  // biome-ignore lint/correctness/useExhaustiveDependencies: remountKey re-attaches the loop when the <video> is remounted
  useEffect(() => {
    const video = videoRef.current;
    if (!video || !src) return;

    let timeout: ReturnType<typeof setTimeout> | undefined;
    let raf: number | undefined;
    let cancelled = false;

    const play = () => {
      if (cancelled) return;
      video.currentTime = 0;
      video.play().catch(() => {});
    };

    const rewind = () => {
      if (cancelled) return;
      const from = video.currentTime;
      const startedAt = performance.now();

      const step = (now: number) => {
        if (cancelled) return;
        const progress = Math.min((now - startedAt) / REWIND_MS, 1);
        video.currentTime = from * (1 - easeInOutCubic(progress));

        if (progress < 1) {
          raf = requestAnimationFrame(step);
        } else {
          timeout = setTimeout(play, START_HOLD_MS);
        }
      };
      raf = requestAnimationFrame(step);
    };

    const handleEnded = () => {
      timeout = setTimeout(rewind, END_HOLD_MS);
    };

    video.loop = false;
    video.addEventListener('ended', handleEnded);
    if (video.ended) handleEnded();

    return () => {
      cancelled = true;
      video.removeEventListener('ended', handleEnded);
      if (timeout) clearTimeout(timeout);
      if (raf) cancelAnimationFrame(raf);
    };
  }, [videoRef, src, remountKey]);
}
