import { invoke } from '@tauri-apps/api/core';
import { type RefObject, useEffect } from 'react';
import { enqueueMpvCommand } from './details-background-mpv';

const SYNC_INTERVAL_MS = 500;
/** Seconds apart that are not noticed. */
const IN_SYNC_S = 0.04;
/** From here on the sound jumps to the picture. Below, the speed of the picture makes up for it. */
const JUMP_FROM_S = 0.35;
/** A jump takes a moment to settle: measuring it before would chain one after another. */
const JUMP_COOLDOWN_MS = 2000;
const MAX_RATE_CHANGE = 0.06;
/**
 * WebKit (the webview of macOS) freezes the picture, for as long as it goes on, when its speed
 * changes every little while. There the sound only jumps to it.
 */
const CAN_CHANGE_RATE = !/Macintosh/.test(navigator.userAgent);

function setRate(video: HTMLVideoElement, rate: number): void {
  if (CAN_CHANGE_RATE) video.playbackRate = rate;
}

interface SoundStatus {
  position: number | null;
  pausedForCache: boolean;
  seeking: boolean;
  eofReached: boolean;
}

/** Speed of the picture that brings it to its sound. `drift`: seconds the sound is ahead. */
function getCatchUpRate(drift: number): number {
  if (Math.abs(drift) <= IN_SYNC_S) return 1;
  return 1 + Math.max(-MAX_RATE_CHANGE, Math.min(MAX_RATE_CHANGE, drift / 2));
}

function isStalled(video: HTMLVideoElement): boolean {
  return video.paused || video.seeking || video.readyState < HTMLMediaElement.HAVE_FUTURE_DATA;
}

/**
 * Keeps the sound of a theme video (mpv) with its picture (webview): they are two players, with two
 * downloads, and each start or stall of one of them set them apart for good. When the picture stalls,
 * the sound waits for it.
 */
export function useThemeVideoSync(
  videoRef: RefObject<HTMLVideoElement | null> | undefined,
  isLoadedRef: RefObject<boolean>,
  isDisposedRef: RefObject<boolean>,
): void {
  useEffect(() => {
    if (!videoRef) return;

    let isBusy = false;
    let isSoundHeld = false;
    let lastJumpAt = 0;
    let lastPictureTime: number | undefined;
    const isOver = () => isDisposedRef.current || !isLoadedRef.current;

    const sync = async () => {
      const video = videoRef.current;
      if (!video || video.ended || isOver()) return;

      // A picture can also stop while saying it plays: the sound jumping back to it would repeat
      // the same seconds again and again
      const isFrozen = video.currentTime === lastPictureTime;
      lastPictureTime = video.currentTime;

      if (isFrozen || isStalled(video)) {
        // Every time: another file loaded meanwhile plays on its own
        await invoke('pause');
        isSoundHeld = true;
        return;
      }

      const jumpToPicture = async () => {
        lastJumpAt = performance.now();
        setRate(video, 1);
        await invoke('set_position', { position: video.currentTime });
      };

      if (isSoundHeld) {
        await jumpToPicture().catch(() => undefined);
        await invoke('play');
        isSoundHeld = false;
        return;
      }

      const askedAt = video.currentTime;
      const status = await invoke<SoundStatus>('get_playback_status');
      if (status.position === null || status.eofReached) {
        setRate(video, 1);
        return;
      }
      if (status.seeking || status.pausedForCache) return;

      // The position was read somewhere between the question and the answer
      const drift = status.position - (askedAt + video.currentTime) / 2;
      if (Math.abs(drift) < JUMP_FROM_S) {
        setRate(video, getCatchUpRate(drift));
      } else if (performance.now() - lastJumpAt > JUMP_COOLDOWN_MS) {
        await jumpToPicture();
      }
    };

    const interval = window.setInterval(() => {
      if (isBusy) return;
      if (isOver()) {
        if (videoRef.current) setRate(videoRef.current, 1);
        return;
      }
      isBusy = true;
      // In the queue, so that nothing here reaches mpv once this sound is stopped
      void enqueueMpvCommand(sync)
        .catch(() => undefined)
        .finally(() => {
          isBusy = false;
        });
    }, SYNC_INTERVAL_MS);

    return () => window.clearInterval(interval);
  }, [videoRef, isLoadedRef, isDisposedRef]);
}
