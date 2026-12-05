import { useGetVideoSegments } from '@seerial/api';
import { getPlaybackSegmentState, type MediaSegments, type SkipSegmentKind } from '@seerial/domain';
import { useCallback, useEffect, useState } from 'react';
import { useSettingsStore } from '@/shared/stores';
import { useMpvPlayer } from './use-mpv-player';

const PROGRESS_POLL_INTERVAL_MS = 500;

interface PlaybackProgress {
  position: number;
  duration: number;
}

const NO_PROGRESS: PlaybackProgress = { position: 0, duration: 0 };

/** Position and duration of the video, polled only while `enabled`. */
function usePlaybackProgress(enabled: boolean) {
  const mpv = useMpvPlayer();
  const [progress, setProgress] = useState<PlaybackProgress>(NO_PROGRESS);

  useEffect(() => {
    if (!enabled) {
      setProgress(NO_PROGRESS);
      return;
    }

    const interval = window.setInterval(async () => {
      try {
        const { position, duration } = await mpv.getPlaybackStatus();
        if (typeof position === 'number' && typeof duration === 'number' && duration > 0) {
          setProgress({ position, duration });
        }
      } catch {
        // mpv may be reloading: keep the last known state
      }
    }, PROGRESS_POLL_INTERVAL_MS);

    return () => window.clearInterval(interval);
  }, [enabled, mpv.getPlaybackStatus]);

  return [progress, setProgress] as const;
}

interface PlaybackSegments {
  /** Intro, recap or credits being played that can be skipped */
  skipKind: SkipSegmentKind | null;
  /** Jumps to the end of that segment */
  skip: () => void;
  /** Whether to offer the next episode now */
  showNextEpisode: boolean;
}

/**
 * Skip buttons and the moment to offer the next episode, from the segments of TheIntroDB. Without
 * them, the next episode is offered near the end of the video, and nothing can be skipped.
 */
export function usePlaybackSegments(
  videoId: string,
  hasNextEpisode: boolean,
  onSeekCommitted?: (position: number) => void,
): PlaybackSegments {
  const mpv = useMpvPlayer();
  // Turned off, the player behaves as without segments: next episode near the end, no skipping
  const enabled = useSettingsStore((state) => state.settings.skipSegments);
  const { data } = useGetVideoSegments<MediaSegments | null>(videoId, {
    enabled: enabled && !!videoId,
    staleTime: Number.POSITIVE_INFINITY,
  });
  const segments = enabled ? data : null;

  const [progress, setProgress] = usePlaybackProgress(hasNextEpisode || !!segments);
  const state = getPlaybackSegmentState(segments ?? null, progress.position, progress.duration);
  const skipTo = state.skip?.to;

  const skip = useCallback(() => {
    if (skipTo === undefined) return;
    void mpv.setPosition(skipTo);
    onSeekCommitted?.(skipTo);
    // Hidden at once, without waiting for the next poll
    setProgress((current) => ({ ...current, position: skipTo }));
  }, [skipTo, mpv.setPosition, onSeekCommitted, setProgress]);

  return {
    skipKind: state.skip?.kind ?? null,
    skip,
    showNextEpisode: state.showNextEpisode,
  };
}
