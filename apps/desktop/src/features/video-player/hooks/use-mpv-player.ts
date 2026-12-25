import { invoke } from '@tauri-apps/api/core';
import { useCallback } from 'react';
import { cancelPlaybackHold, forgetPreparedFormat } from '@/shared/utils/playback-delay';
import {
  getPlaybackSegment,
  toFileTime,
  toSegmentDuration,
  toSegmentTime,
} from '../utils/playback-segment';

const READY_POLL_INTERVAL_MS = 250;
/** mpv still idle this long after a load means the file could not be opened. */
const LOAD_FAILED_IDLE_MS = 3000;

export interface MpvPlaybackStatus {
  position?: number;
  duration?: number;
  pausedForCache: boolean;
  seeking: boolean;
  idleActive: boolean;
  eofReached: boolean;
  droppedFrames?: number;
  /** Seconds buffered ahead */
  cacheDuration?: number | null;
}

/**
 * Thin abstraction over the MPV Tauri IPC commands for the video player.
 * All native player communication should go through this hook instead of
 * calling invoke() directly from components.
 */
export function useMpvPlayer() {
  const embedMpv = useCallback(() => invoke('embed_mpv').catch(console.error), []);

  const loadUrl = useCallback(async (url: string, gainDb?: number | null, decode = false) => {
    const segment = getPlaybackSegment();
    // The volume belongs to the mpv session, not to the file: the theme music of the details lowers
    // it, and a video must not inherit that
    await invoke('set_volume', { volume: 100 }).catch(console.error);
    return invoke('load_url', {
      url,
      gainDb,
      decode,
      start: segment?.start,
      end: segment?.end,
    });
  }, []);

  const play = useCallback(() => invoke('play').catch(console.error), []);

  const pause = useCallback(() => {
    cancelPlaybackHold();
    return invoke('pause').catch(console.error);
  }, []);

  const stop = useCallback(() => {
    cancelPlaybackHold();
    forgetPreparedFormat();
    return invoke('stop').catch(console.error);
  }, []);

  const stopAndEmbed = useCallback(async () => {
    cancelPlaybackHold();
    forgetPreparedFormat();
    await invoke('stop').catch(console.error);
    await invoke('embed_mpv').catch(console.error);
  }, []);

  const togglePlayPause = useCallback(() => {
    cancelPlaybackHold();
    return invoke('toggle_play_pause').catch(console.error);
  }, []);

  const getPosition = useCallback(
    async () => toSegmentTime(await invoke<number>('get_position')),
    [],
  );

  const getDuration = useCallback(
    async () => toSegmentDuration(await invoke<number>('get_duration')),
    [],
  );

  const setPosition = useCallback(
    (position: number) => invoke<void>('set_position', { position: toFileTime(position) }),
    [],
  );

  /** Fast, approximate seek (nearest keyframe): for resuming, not for user seeks. */
  const seekToKeyframe = useCallback(
    (position: number) => invoke<void>('seek_keyframe', { position: toFileTime(position) }),
    [],
  );

  const getPlaybackStatus = useCallback(async () => {
    const status = await invoke<MpvPlaybackStatus>('get_playback_status');
    if (!getPlaybackSegment()) return status;
    return {
      ...status,
      position: status.position === undefined ? undefined : toSegmentTime(status.position),
      duration: status.duration === undefined ? undefined : toSegmentDuration(status.duration),
    };
  }, []);

  const setVolume = useCallback((volume: number) => invoke('set_volume', { volume }), []);

  const setAudioTrack = useCallback(
    (trackId: number) => invoke('set_audio_track', { trackId }),
    [],
  );

  const setSubtitleTrack = useCallback(
    (trackId: number) => invoke('set_subtitle_track', { trackId }),
    [],
  );

  /**
   * Adds a subtitle file (by URL) to the playing file without selecting it. Resolves with its mpv
   * id (for {@link setExternalSubtitleTrack}), or null when mpv could not read it.
   * mpv forgets these files on every load.
   */
  const addExternalSubtitle = useCallback(
    (url: string, title: string, language: string) =>
      invoke<number | null>('add_external_subtitle', { url, title, language }),
    [],
  );

  const setExternalSubtitleTrack = useCallback(
    (mpvId: number) => invoke('set_external_subtitle_track', { mpvId }),
    [],
  );

  const waitForReady = useCallback(async (timeoutMs: number): Promise<boolean> => {
    const startedAt = Date.now();

    const pollUntilReady = async (): Promise<boolean> => {
      if (Date.now() - startedAt >= timeoutMs) {
        return false;
      }

      try {
        const status = await invoke<MpvPlaybackStatus>('get_playback_status');
        const { duration } = status;
        if (typeof duration === 'number' && Number.isFinite(duration) && duration > 0) {
          return true;
        }
        // Opening a file (even a slow one, e.g. a disk spinning up) leaves idle mode at once:
        // still idle means mpv gave up on it, no point in waiting for the timeout
        if (status.idleActive && Date.now() - startedAt >= LOAD_FAILED_IDLE_MS) {
          return false;
        }
      } catch {
        // Keep polling until timeout to allow MPV buffering and metadata parsing.
      }

      await new Promise<void>((resolve) => setTimeout(resolve, READY_POLL_INTERVAL_MS));
      return pollUntilReady();
    };

    return pollUntilReady();
  }, []);

  return {
    embedMpv,
    loadUrl,
    play,
    pause,
    stop,
    stopAndEmbed,
    togglePlayPause,
    getPosition,
    getDuration,
    setPosition,
    seekToKeyframe,
    getPlaybackStatus,
    setVolume,
    setAudioTrack,
    setSubtitleTrack,
    addExternalSubtitle,
    setExternalSubtitleTrack,
    waitForReady,
  };
}
