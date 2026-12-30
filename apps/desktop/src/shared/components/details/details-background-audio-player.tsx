import { getSignedSongStreamUrl, getSignedVideoStreamUrlPassthrough } from '@seerial/api';
import { useServerStore } from '@seerial/stores';
import { invoke } from '@tauri-apps/api/core';
import { type RefObject, useCallback, useEffect, useMemo, useRef } from 'react';
import { useAppSettingsMpv } from '@/features/video-player/hooks/use-app-settings-mpv';
import { useSettingsStore } from '@/shared/stores';
import { getSignedUrlFileIdentity } from '@/shared/utils/signed-url-identity';
import {
  addGainToMpvVolume,
  enqueueMpvCommand,
  fadeOutAndStopMpv,
  getBackgroundPlaybackVolume,
  getThemeVideoGainDb,
  waitForMediaReady,
} from './details-background-mpv';
import { useThemeVideoSync } from './use-theme-video-sync';

const LOAD_TIMEOUT_MS = 5000;
const PLAYER_HEALTH_POLL_INTERVAL_MS = 500;
const AUDIO_LOOP_DELAY_MS = 3000;

interface PlaybackStatus {
  eofReached: boolean;
}

interface DetailsBackgroundAudioPlayerProps {
  localId: string;
  /**
   * `themeVideo`: the sound of the theme video of the title, whose picture the webview draws. The
   * webview cannot play it while mpv holds the audio device in exclusive mode, so it goes through
   * mpv like the theme music.
   */
  source?: 'song' | 'themeVideo';
  /** The picture of the theme video, which its sound follows. */
  videoRef?: RefObject<HTMLVideoElement | null>;
  onUnavailable?: () => void;
}

function DetailsBackgroundAudioPlayer({
  localId,
  source = 'song',
  videoRef,
  onUnavailable,
}: DetailsBackgroundAudioPlayerProps) {
  const serverUrl = useServerStore((state) => state.selectedServer?.url ?? '');
  const themeMusicVolume = useSettingsStore((state) => state.settings.themeMusicVolume);

  useAppSettingsMpv();

  const isDisposedRef = useRef(false);
  const loadAttemptRef = useRef(0);
  const eofGuardRef = useRef(false);
  const loopTimerRef = useRef<number | null>(null);
  const originalVolumeRef = useRef<number>(100);
  const currentSongIdentityRef = useRef<string | null>(null);
  const hasActivePlaybackRef = useRef(false);
  /** The file in mpv is the one of `localId`, loaded: its position can be compared */
  const isLoadedRef = useRef(false);
  /** Evens out the loudness of the theme videos. Songs play as they are */
  const gainDbRef = useRef(0);

  const targetVolume = useMemo(
    () => getBackgroundPlaybackVolume(themeMusicVolume),
    [themeMusicVolume],
  );

  const clearLoopTimer = useCallback(() => {
    if (loopTimerRef.current !== null) {
      window.clearTimeout(loopTimerRef.current);
      loopTimerRef.current = null;
    }
  }, []);

  const stopPlayback = useCallback(async () => {
    clearLoopTimer();

    await enqueueMpvCommand(async () => {
      await fadeOutAndStopMpv(originalVolumeRef.current, () => false);
    });

    hasActivePlaybackRef.current = false;
    isLoadedRef.current = false;
    currentSongIdentityRef.current = null;
  }, [clearLoopTimer]);

  const loadAndPlay = useCallback(async () => {
    if (!localId || !serverUrl || targetVolume <= 0) {
      return false;
    }

    const currentAttempt = ++loadAttemptRef.current;

    try {
      await enqueueMpvCommand(async () => {
        // Only when nothing of ours is playing: otherwise the volume read is already the lowered one
        // of the theme, and "restoring" it on leaving left the next video quiet
        if (!hasActivePlaybackRef.current) {
          try {
            originalVolumeRef.current = await invoke<number>('get_volume');
          } catch {
            originalVolumeRef.current = 100;
          }
        }

        const signedUrl =
          source === 'themeVideo'
            ? await getSignedVideoStreamUrlPassthrough({
                filePath: 'none',
                localId,
                expiresIn: '10m',
              })
            : await getSignedSongStreamUrl({
                filePath: 'none',
                localId,
                expiresIn: '10m',
                isDesktop: true,
              });

        const nextSongIdentity = signedUrl ? getSignedUrlFileIdentity(signedUrl) : null;
        const canReuseCurrentPlayback =
          !!nextSongIdentity &&
          hasActivePlaybackRef.current &&
          currentSongIdentityRef.current === nextSongIdentity;

        if (canReuseCurrentPlayback) {
          await invoke('set_volume', {
            volume: addGainToMpvVolume(targetVolume, gainDbRef.current),
          });
          return;
        }

        if (!signedUrl || isDisposedRef.current || currentAttempt !== loadAttemptRef.current) {
          throw new Error('Background audio is not available');
        }

        isLoadedRef.current = false;
        gainDbRef.current = source === 'themeVideo' ? getThemeVideoGainDb(signedUrl) : 0;
        await invoke('embed_mpv');
        await Promise.all([
          invoke('set_volume', { volume: addGainToMpvVolume(targetVolume, gainDbRef.current) }),
          invoke('load_url', {
            url: `${serverUrl}${signedUrl}`,
            audioOnly: source === 'themeVideo',
            // Also a Dolby theme: the feedback sounds can only be mixed into decoded sound
            decode: true,
          }),
        ]);

        currentSongIdentityRef.current = nextSongIdentity;
      });

      const ready = await waitForMediaReady(LOAD_TIMEOUT_MS, () => {
        return isDisposedRef.current || currentAttempt !== loadAttemptRef.current;
      });

      if (!ready || isDisposedRef.current || currentAttempt !== loadAttemptRef.current) {
        throw new Error('Background audio timed out');
      }

      await enqueueMpvCommand(async () => {
        if (isDisposedRef.current || currentAttempt !== loadAttemptRef.current) {
          return;
        }

        // The picture started before its sound was ready. Not when the same one was kept playing
        const pictureTime = videoRef?.current?.currentTime ?? 0;
        if (!isLoadedRef.current && pictureTime > 0) {
          await invoke('set_position', { position: pictureTime }).catch(() => undefined);
        }

        await invoke('play');
        hasActivePlaybackRef.current = true;
        isLoadedRef.current = true;
      });

      return true;
    } catch {
      if (!isDisposedRef.current && currentAttempt === loadAttemptRef.current) {
        onUnavailable?.();
      }

      return false;
    }
  }, [localId, onUnavailable, serverUrl, source, targetVolume, videoRef]);

  useThemeVideoSync(videoRef, isLoadedRef, isDisposedRef);

  // Stop only when leaving: another season (localId) may play the same theme, which
  // loadAndPlay keeps playing; stopping first restarted it on every season change
  useEffect(() => {
    isDisposedRef.current = false;
    return () => {
      isDisposedRef.current = true;
      void stopPlayback();
    };
  }, [stopPlayback]);

  useEffect(() => {
    eofGuardRef.current = false;

    if (!localId || !serverUrl || targetVolume <= 0) {
      // Theme music turned off in the settings while it was playing
      if (hasActivePlaybackRef.current) void stopPlayback();
      return;
    }

    void loadAndPlay();
  }, [localId, loadAndPlay, serverUrl, stopPlayback, targetVolume]);

  useEffect(() => {
    if (!localId || !serverUrl || targetVolume <= 0 || !hasActivePlaybackRef.current) {
      return;
    }

    void enqueueMpvCommand(async () => {
      await invoke('set_volume', { volume: addGainToMpvVolume(targetVolume, gainDbRef.current) });
    });
  }, [localId, serverUrl, targetVolume]);

  useEffect(() => {
    // The sound of a video does not start again by itself: it ends with its picture
    if (!localId || !serverUrl || targetVolume <= 0 || source === 'themeVideo') {
      return;
    }

    const interval = window.setInterval(() => {
      void invoke<PlaybackStatus>('get_playback_status')
        .then((status) => {
          if (!status.eofReached) {
            eofGuardRef.current = false;
            return;
          }

          if (eofGuardRef.current) {
            return;
          }

          eofGuardRef.current = true;
          clearLoopTimer();
          loopTimerRef.current = window.setTimeout(() => {
            eofGuardRef.current = false;
            void loadAndPlay();
          }, AUDIO_LOOP_DELAY_MS);
        })
        .catch(() => undefined);
    }, PLAYER_HEALTH_POLL_INTERVAL_MS);

    return () => {
      window.clearInterval(interval);
      clearLoopTimer();
    };
  }, [clearLoopTimer, loadAndPlay, localId, serverUrl, source, targetVolume]);

  return null;
}

export default DetailsBackgroundAudioPlayer;
